"""Prysm-backed optical simulation computation."""

from __future__ import annotations

import math
from functools import lru_cache
from typing import Mapping, Sequence, cast

import numpy as np

from hoa_visualizer_utils.simulation.aperture import ApertureSpec
from hoa_visualizer_utils.simulation.models import (
    MtfData,
    OpticalSimulation,
    SimulationInputs,
    SimulationSampling,
)
from hoa_visualizer_utils.simulation.targets import (
    JUPITER_502NM_DIAMETER_ARCMIN,
    SUPPORTED_TARGET_IDS,
    _make_jupiter_rgb_target,
    _make_target,
)

# Angular equivalent of 0.5625 um image sampling at 17 mm effective focal length.
DEFAULT_EFFECTIVE_FOCAL_LENGTH_MM = 17
DEFAULT_IMAGE_DX_ARCMIN = 0.11374897399181322
SNELLEN_E_DEFAULT_IMAGE_HEIGHT_FRACTION = 0.125
LOGMAR_CHART_DEFAULT_IMAGE_WIDTH_FRACTION = 0.8
LOGMAR_CHART_WIDEST_ROW_ARCMIN = 450
JUPITER_502NM_DEFAULT_IMAGE_DIAMETER_FRACTION = 0.7
POINT_SOURCE_AIRY_DIAMETER_PX = 64
WIDE_POINT_SOURCE_SAMPLING_MULTIPLIER = 4
SEEING_REFERENCE_WAVELENGTH_NM = 550
_DEFAULT_IMAGE_DX_ARCMIN_SENTINEL = object()


def compute_simulation(
    entrance_pupil_diameter_mm: float,
    wavelength_weights: Sequence[tuple[float, float]],
    zernike_coefficients_by_wavelength: Sequence[Mapping[tuple[int, int], float]],
    target_id: str,
    *,
    pupil_samples: int = 1024,
    image_samples: int = 2048,
    image_dx_arcmin: float | None = cast(
        float | None,
        _DEFAULT_IMAGE_DX_ARCMIN_SENTINEL,
    ),
    aperture: ApertureSpec | None = None,
    diagnostic_wavelength_nm: float | None = None,
    fwhm_seeing_arcsec: float = 0,
    seeing_exposure: str = "long",
    seeing_seed: int = 0,
    sampling_aperture_diameter_mm: float | None = None,
) -> OpticalSimulation:
    """Compute target, PSF, convolved image, and wavefront data.

    ``fwhm_seeing_arcsec`` is the long-exposure seeing FWHM at 550 nm. With
    ``seeing_exposure="short"`` it sets the strength of one frozen, tilt-removed
    atmosphere snapshot selected by ``seeing_seed``.

    ``sampling_aperture_diameter_mm`` replaces the entrance pupil diameter when
    choosing the default field of view of point sources, so that systems with
    different apertures can share one angular scale.
    """

    resolved_aperture = (aperture or ApertureSpec()).validated()
    validated_channels = _validate_wavelength_channels(
        wavelength_weights,
        zernike_coefficients_by_wavelength,
    )
    if not math.isfinite(fwhm_seeing_arcsec) or fwhm_seeing_arcsec < 0:
        raise ValueError("fwhm_seeing_arcsec must be finite and non-negative")
    if seeing_exposure not in {"long", "short"}:
        raise ValueError("seeing_exposure must be 'long' or 'short'")
    if not isinstance(seeing_seed, int) or seeing_seed < 0:
        raise ValueError("seeing_seed must be a non-negative integer")
    if sampling_aperture_diameter_mm is None:
        sampling_aperture_diameter_mm = entrance_pupil_diameter_mm
    else:
        _validate_positive_finite(
            sampling_aperture_diameter_mm,
            "sampling_aperture_diameter_mm",
        )
    is_rgb = len(validated_channels) == 3
    default_representative_index = 1 if is_rgb else 0
    sampling_wavelength_nm = validated_channels[default_representative_index][0]
    representative_index = _resolve_diagnostic_channel_index(
        validated_channels,
        default_representative_index=default_representative_index,
        diagnostic_wavelength_nm=diagnostic_wavelength_nm,
    )
    representative_wavelength_nm = validated_channels[representative_index][0]
    resolved_image_dx_arcmin = _resolve_image_dx_arcmin(
        target_id,
        image_samples,
        image_dx_arcmin,
        entrance_pupil_diameter_mm=sampling_aperture_diameter_mm,
        wavelength_nm=sampling_wavelength_nm,
    )
    prysm_image_dx_um = _angular_dx_to_image_dx_um(
        DEFAULT_EFFECTIVE_FOCAL_LENGTH_MM,
        resolved_image_dx_arcmin,
    )

    from prysm import coordinates, convolution, propagation

    xi, eta = coordinates.make_xy_grid(pupil_samples, diameter=entrance_pupil_diameter_mm)
    r, t = coordinates.cart_to_polar(xi, eta)
    pupil_dx_mm = float(xi[0, 1] - xi[0, 0])
    aperture_radius_mm = entrance_pupil_diameter_mm / 2
    amp = resolved_aperture.amplitude(aperture_radius_mm, xi, eta, r)
    pupil_mask = amp > 0
    atmosphere_nm: np.ndarray | None = None
    if seeing_exposure == "short" and fwhm_seeing_arcsec > 0:
        atmosphere_nm = _short_exposure_atmosphere_nm(
            pupil_samples,
            seeing_seed,
            entrance_pupil_diameter_mm=entrance_pupil_diameter_mm,
            fwhm_seeing_arcsec=fwhm_seeing_arcsec,
        )
    long_exposure_fwhm_arcsec = fwhm_seeing_arcsec if seeing_exposure == "long" else 0

    channels = []
    for channel_wavelength_nm, channel_weight, channel_coefficients in validated_channels:
        channels.append(
            (
                channel_wavelength_nm,
                channel_weight,
                _validate_inputs(
                    entrance_pupil_diameter_mm,
                    channel_coefficients,
                    target_id,
                    channel_wavelength_nm,
                    pupil_samples,
                    image_samples,
                    resolved_image_dx_arcmin,
                ),
            )
        )

    if not is_rgb:
        wavelength_nm, channel_weight, coefficients = channels[0]
        psf, wavefront_nm, focused_dx_um = _compute_psf(
            amp,
            r,
            t,
            pupil_mask,
            coefficients,
            wavelength_nm=wavelength_nm,
            aperture_radius_mm=aperture_radius_mm,
            pupil_dx_mm=pupil_dx_mm,
            prysm_image_dx_um=prysm_image_dx_um,
            image_samples=image_samples,
            propagation=propagation,
            long_exposure_fwhm_arcsec=long_exposure_fwhm_arcsec,
            atmosphere_nm=atmosphere_nm,
        )
        x, y = coordinates.make_xy_grid(psf.shape, dx=focused_dx_um)
        target = _make_target(
            target_id,
            x,
            y,
            image_dx_arcmin=resolved_image_dx_arcmin,
        )
        convolved_image = (
            _convolve_target(target, psf, target_id, convolution) * channel_weight
        )
        representative_coefficients = coefficients
    else:
        channel_results = [
            _compute_psf(
                amp,
                r,
                t,
                pupil_mask,
                channel_coefficients,
                wavelength_nm=channel_wavelength_nm,
                aperture_radius_mm=aperture_radius_mm,
                pupil_dx_mm=pupil_dx_mm,
                prysm_image_dx_um=prysm_image_dx_um,
                image_samples=image_samples,
                propagation=propagation,
                long_exposure_fwhm_arcsec=long_exposure_fwhm_arcsec,
                atmosphere_nm=atmosphere_nm,
            )
            for channel_wavelength_nm, _, channel_coefficients in channels
        ]
        psf = channel_results[representative_index][0]
        wavefront_nm = channel_results[representative_index][1]
        focused_dx_um = channel_results[representative_index][2]
        representative_coefficients = channels[representative_index][2]
        x, y = coordinates.make_xy_grid(psf.shape, dx=focused_dx_um)
        if target_id == "jupiter":
            target = _make_jupiter_rgb_target(
                psf.shape,
                image_dx_arcmin=resolved_image_dx_arcmin,
            )
            target_channels = [target[..., channel] for channel in range(3)]
        else:
            target = _make_target(
                target_id,
                x,
                y,
                image_dx_arcmin=resolved_image_dx_arcmin,
            )
            target_channels = [target, target, target]

        convolved_image = np.stack(
            [
                _convolve_target(channel_target, channel_psf, target_id, convolution)
                * channel_weight
                for channel_target, (channel_psf, _, _), (_, channel_weight, _) in zip(
                    target_channels,
                    channel_results,
                    channels,
                )
            ],
            axis=-1,
        )
        wavelength_nm = representative_wavelength_nm

    mtf_psf, mtf_dx_um = _compute_mtf_diagnostic_psf(
        psf,
        focused_dx_um=focused_dx_um,
        entrance_pupil_diameter_mm=entrance_pupil_diameter_mm,
        amp=amp,
        r=r,
        t=t,
        pupil_mask=pupil_mask,
        coefficients=representative_coefficients,
        wavelength_nm=representative_wavelength_nm,
        aperture_radius_mm=aperture_radius_mm,
        pupil_dx_mm=pupil_dx_mm,
        image_samples=image_samples,
        propagation=propagation,
        long_exposure_fwhm_arcsec=long_exposure_fwhm_arcsec,
        atmosphere_nm=atmosphere_nm,
    )

    return OpticalSimulation(
        target_id=target_id,
        target=np.asarray(target, dtype=float),
        psf=psf,
        convolved_image=np.asarray(convolved_image, dtype=float),
        wavefront_nm=np.asarray(wavefront_nm, dtype=float),
        mtf=_compute_mtf_data(mtf_psf, image_dx_um=mtf_dx_um),
        pupil_mask=np.asarray(pupil_mask, dtype=bool),
        sampling=SimulationSampling(
            wavelength_nm=wavelength_nm,
            pupil_samples=pupil_samples,
            image_samples=image_samples,
            image_dx_arcmin=resolved_image_dx_arcmin,
            pupil_dx_mm=pupil_dx_mm,
        ),
        inputs=SimulationInputs(
            entrance_pupil_diameter_mm=entrance_pupil_diameter_mm,
            effective_focal_length_mm=DEFAULT_EFFECTIVE_FOCAL_LENGTH_MM,
            zernike_coefficients=dict(representative_coefficients),
            target_id=target_id,
            aperture=resolved_aperture,
        ),
    )


def _compute_mtf_data(psf: np.ndarray, *, image_dx_um: float) -> MtfData:
    """Compute one-sided X, Y, and azimuthal-average MTF slices."""

    from prysm.otf import mtf_from_psf

    mtf = mtf_from_psf(psf, dx=image_dx_um)
    slices = mtf.slices(twosided=False)
    spatial_frequency_cycles_per_mm, x_mtf = slices.x
    y_spatial_frequency_cycles_per_mm, y_mtf = slices.y
    azavg_spatial_frequency_cycles_per_mm, azimuthal_average_mtf = slices.azavg
    spatial_frequency_cycles_per_mm = np.asarray(
        spatial_frequency_cycles_per_mm,
        dtype=float,
    )
    y_spatial_frequency_cycles_per_mm = np.asarray(
        y_spatial_frequency_cycles_per_mm,
        dtype=float,
    )
    azavg_spatial_frequency_cycles_per_mm = np.asarray(
        azavg_spatial_frequency_cycles_per_mm,
        dtype=float,
    )

    return MtfData(
        spatial_frequency_cycles_per_mm=spatial_frequency_cycles_per_mm,
        x_mtf=np.asarray(x_mtf, dtype=float),
        y_mtf=np.interp(
            spatial_frequency_cycles_per_mm,
            y_spatial_frequency_cycles_per_mm,
            np.asarray(y_mtf, dtype=float),
        ),
        azimuthal_average_mtf=np.interp(
            spatial_frequency_cycles_per_mm,
            azavg_spatial_frequency_cycles_per_mm,
            np.asarray(azimuthal_average_mtf, dtype=float),
        ),
    )


def _validate_wavelength_channels(
    wavelength_weights: Sequence[tuple[float, float]],
    zernike_coefficients_by_wavelength: Sequence[Mapping[tuple[int, int], float]],
) -> list[tuple[float, float, Mapping[tuple[int, int], float]]]:
    """Validate required channel inputs and sort RGB entries into display order."""

    if len(wavelength_weights) not in (1, 3):
        raise ValueError("wavelength_weights must contain exactly 1 or 3 entries")
    if len(zernike_coefficients_by_wavelength) not in (1, 3):
        raise ValueError(
            "zernike_coefficients_by_wavelength must contain exactly 1 or 3 entries"
        )
    if len(wavelength_weights) != len(zernike_coefficients_by_wavelength):
        raise ValueError(
            "wavelength_weights and zernike_coefficients_by_wavelength must have matching lengths"
        )

    channels = []
    for wavelength_weight, coefficients in zip(
        wavelength_weights,
        zernike_coefficients_by_wavelength,
    ):
        if len(wavelength_weight) != 2:
            raise ValueError("wavelength_weights entries must be wavelength/weight pairs")
        channel_wavelength_nm = float(wavelength_weight[0])
        channel_weight = float(wavelength_weight[1])
        if not math.isfinite(channel_wavelength_nm) or channel_wavelength_nm <= 0:
            raise ValueError("wavelength_weights wavelengths must be finite and positive")
        if not math.isfinite(channel_weight) or channel_weight < 0:
            raise ValueError("wavelength_weights weights must be finite and non-negative")
        channels.append((channel_wavelength_nm, channel_weight, coefficients))

    if len(channels) == 1:
        return channels
    return sorted(channels, key=lambda channel: channel[0], reverse=True)


def _resolve_diagnostic_channel_index(
    channels: Sequence[tuple[float, float, Mapping[tuple[int, int], float]]],
    *,
    default_representative_index: int,
    diagnostic_wavelength_nm: float | None,
) -> int:
    """Resolve which channel supplies diagnostic PSF and wavefront fields."""

    if len(channels) == 1 or diagnostic_wavelength_nm is None:
        return default_representative_index

    requested_wavelength_nm = float(diagnostic_wavelength_nm)
    if not math.isfinite(requested_wavelength_nm) or requested_wavelength_nm <= 0:
        raise ValueError("diagnostic_wavelength_nm must match a configured wavelength")

    for index, (channel_wavelength_nm, _, _) in enumerate(channels):
        if channel_wavelength_nm == requested_wavelength_nm:
            return index

    available_wavelengths = ", ".join(str(channel[0]) for channel in channels)
    raise ValueError(
        "diagnostic_wavelength_nm must match a configured wavelength "
        f"({available_wavelengths})"
    )


def _compute_psf(
    amp: np.ndarray,
    r: np.ndarray,
    t: np.ndarray,
    pupil_mask: np.ndarray,
    coefficients: Mapping[tuple[int, int], float],
    *,
    wavelength_nm: float,
    aperture_radius_mm: float,
    pupil_dx_mm: float,
    prysm_image_dx_um: float,
    image_samples: int,
    propagation,
    long_exposure_fwhm_arcsec: float,
    atmosphere_nm: np.ndarray | None,
) -> tuple[np.ndarray, np.ndarray, float]:
    """Compute a normalized PSF and wavefront for one wavelength."""

    from prysm import polynomials

    normalized_radius = r / aperture_radius_mm
    wavefront_nm = np.zeros_like(r, dtype=float)
    for (n, m), coefficient_waves in coefficients.items():
        wavefront_nm += (
            coefficient_waves
            * wavelength_nm
            * polynomials.zernike_nm(n, m, normalized_radius, t, norm=True)
        )
    if atmosphere_nm is not None:
        wavefront_nm += atmosphere_nm
    wavefront_nm = np.where(pupil_mask, wavefront_nm, 0)

    pupil = propagation.Wavefront.from_amp_and_phase(
        amp,
        wavefront_nm,
        wavelength_nm / 1_000,
        pupil_dx_mm,
    )
    focused = pupil.focus_fixed_sampling(
        DEFAULT_EFFECTIVE_FOCAL_LENGTH_MM,
        prysm_image_dx_um,
        image_samples,
        method="czt",
    )
    psf = np.asarray(focused.intensity.data, dtype=float)
    psf = _suppress_psf_replicas(
        psf,
        wavelength_nm=wavelength_nm,
        effective_focal_length_mm=DEFAULT_EFFECTIVE_FOCAL_LENGTH_MM,
        pupil_dx_mm=pupil_dx_mm,
        image_dx_um=float(focused.dx),
    )
    if long_exposure_fwhm_arcsec > 0:
        psf = _apply_long_exposure_seeing(
            psf,
            fwhm_seeing_arcsec=long_exposure_fwhm_arcsec,
            wavelength_nm=wavelength_nm,
            image_dx_um=float(focused.dx),
        )
    psf_sum = psf.sum()
    if not np.isfinite(psf_sum) or psf_sum <= 0:
        raise ValueError("PSF energy must be finite and positive")
    return psf / psf_sum, np.asarray(wavefront_nm, dtype=float), float(focused.dx)


def _apply_long_exposure_seeing(
    psf: np.ndarray,
    *,
    fwhm_seeing_arcsec: float,
    wavelength_nm: float,
    image_dx_um: float,
) -> np.ndarray:
    """Multiply the telescope OTF by the long-exposure Kolmogorov OTF (Fried 1966).

    exp(-3.44 * (wavelength * f / r0)**(5/3)) with r0 = 0.98 * wavelength / FWHM
    depends only on FWHM * f. FWHM scales as wavelength**(-1/5).
    """

    channel_fwhm_radians = math.radians(fwhm_seeing_arcsec / 3600) * (
        wavelength_nm / SEEING_REFERENCE_WAVELENGTH_NM
    ) ** (-1 / 5)
    image_dx_radians = math.atan(image_dx_um / (DEFAULT_EFFECTIVE_FOCAL_LENGTH_MM * 1_000))
    rows, columns = psf.shape
    # Zero-pad so the seeing halo does not wrap around the image edges.
    padded_shape = (2 * rows, 2 * columns)
    frequency = np.hypot(
        np.fft.fftfreq(padded_shape[0], image_dx_radians)[:, np.newaxis],
        np.fft.rfftfreq(padded_shape[1], image_dx_radians),
    )
    atmospheric_otf = np.exp(-3.44 * (channel_fwhm_radians * frequency / 0.98) ** (5 / 3))
    blurred = np.fft.irfft2(np.fft.rfft2(psf, padded_shape) * atmospheric_otf, padded_shape)
    return np.clip(blurred[:rows, :columns], 0, None)


def _short_exposure_atmosphere_nm(
    pupil_samples: int,
    seed: int,
    *,
    entrance_pupil_diameter_mm: float,
    fwhm_seeing_arcsec: float,
) -> np.ndarray:
    """Scale the unit phase screen to an optical path difference for this seeing.

    The path difference is the same at every wavelength, so all channels share it.
    """

    r0_mm = (
        0.98
        * SEEING_REFERENCE_WAVELENGTH_NM
        * 1e-6
        / math.radians(fwhm_seeing_arcsec / 3600)
    )
    phase_to_nm = SEEING_REFERENCE_WAVELENGTH_NM / (2 * math.pi)
    d_over_r0 = entrance_pupil_diameter_mm / r0_mm
    return _unit_phase_screen(pupil_samples, seed) * d_over_r0 ** (5 / 6) * phase_to_nm


@lru_cache(maxsize=1)
def _unit_phase_screen(pupil_samples: int, seed: int) -> np.ndarray:
    """Return a Kolmogorov phase screen in radians for D/r0 = 1, without tilt.

    Filters white noise by the square root of the phase power spectrum
    0.0229 * f**(-11/3), with f in cycles per aperture diameter. The grid spans two
    apertures to limit periodic wrap-around and the loss of large-scale turbulence.
    """

    position = np.linspace(-1, 1, pupil_samples)
    grid_samples = 2 * pupil_samples
    grid_width = grid_samples / (pupil_samples - 1)
    frequency = np.fft.fftfreq(grid_samples, grid_width / grid_samples)
    radial_frequency = np.hypot(frequency[:, np.newaxis], frequency)
    radial_frequency[0, 0] = np.inf
    amplitude = math.sqrt(0.0229) * radial_frequency ** (-11 / 6) / grid_width
    rng = np.random.default_rng(seed)
    noise = rng.standard_normal(amplitude.shape) + 1j * rng.standard_normal(amplitude.shape)
    screen = np.fft.fft2(noise * amplitude).real[:pupil_samples, :pupil_samples]

    # Fit and remove piston and tilt over the full aperture so the image stays centered.
    x, y = np.meshgrid(position, position)
    basis = np.stack([np.ones_like(x), x, y], axis=-1)
    inside = x**2 + y**2 <= 1
    fit = np.linalg.lstsq(basis[inside], screen[inside], rcond=None)[0]
    screen = screen - basis @ fit
    screen.flags.writeable = False
    return screen


def _compute_mtf_diagnostic_psf(
    psf: np.ndarray,
    *,
    focused_dx_um: float,
    entrance_pupil_diameter_mm: float,
    amp: np.ndarray,
    r: np.ndarray,
    t: np.ndarray,
    pupil_mask: np.ndarray,
    coefficients: Mapping[tuple[int, int], float],
    wavelength_nm: float,
    aperture_radius_mm: float,
    pupil_dx_mm: float,
    image_samples: int,
    propagation,
    long_exposure_fwhm_arcsec: float,
    atmosphere_nm: np.ndarray | None,
) -> tuple[np.ndarray, float]:
    mtf_dx_um = _mtf_diagnostic_image_dx_um(
        focused_dx_um,
        entrance_pupil_diameter_mm=entrance_pupil_diameter_mm,
    )
    if mtf_dx_um == focused_dx_um:
        return psf, focused_dx_um

    mtf_psf, _, actual_mtf_dx_um = _compute_psf(
        amp,
        r,
        t,
        pupil_mask,
        coefficients,
        wavelength_nm=wavelength_nm,
        aperture_radius_mm=aperture_radius_mm,
        pupil_dx_mm=pupil_dx_mm,
        prysm_image_dx_um=mtf_dx_um,
        image_samples=image_samples,
        propagation=propagation,
        long_exposure_fwhm_arcsec=long_exposure_fwhm_arcsec,
        atmosphere_nm=atmosphere_nm,
    )
    return mtf_psf, actual_mtf_dx_um


def _mtf_diagnostic_image_dx_um(
    focused_dx_um: float,
    *,
    entrance_pupil_diameter_mm: float,
) -> float:
    max_frequency_cycles_per_mm = (
        _dawes_frequency_cycles_per_mm(entrance_pupil_diameter_mm) * 1.12
    )
    max_dx_um = 1_000 / (2 * max_frequency_cycles_per_mm)
    return max_dx_um


def _dawes_frequency_cycles_per_mm(entrance_pupil_diameter_mm: float) -> float:
    dawes_arcsec = 116 / entrance_pupil_diameter_mm
    dawes_radians = math.radians(dawes_arcsec / 3600)
    image_plane_separation_mm = DEFAULT_EFFECTIVE_FOCAL_LENGTH_MM * math.tan(
        dawes_radians
    )
    return 1 / image_plane_separation_mm


def _convolve_target(target: np.ndarray, psf: np.ndarray, target_id: str, convolution):
    if target_id in {"point_source", "wide_point_source"}:
        return psf / psf.max()
    convolved_image = convolution.conv(target, psf)
    return np.clip(convolved_image, 0, 1)


def _validate_inputs(
    entrance_pupil_diameter_mm: float,
    zernike_coefficients: Mapping[tuple[int, int], float],
    target_id: str,
    wavelength_nm: float,
    pupil_samples: int,
    image_samples: int,
    image_dx_arcmin: float,
) -> dict[tuple[int, int], float]:
    """Validate simulation inputs and normalize coefficient values."""

    _validate_positive_finite(
        entrance_pupil_diameter_mm,
        "entrance_pupil_diameter_mm",
    )
    _validate_positive_finite(wavelength_nm, "wavelength_nm")
    _validate_positive_finite(image_dx_arcmin, "image_dx_arcmin")
    _validate_positive_int(pupil_samples, "pupil_samples")
    _validate_positive_int(image_samples, "image_samples")
    if target_id not in SUPPORTED_TARGET_IDS:
        raise ValueError(f"target_id must be one of {sorted(SUPPORTED_TARGET_IDS)}")

    return _validate_zernike_mapping(zernike_coefficients)


def _validate_zernike_mapping(
    zernike_coefficients: Mapping[tuple[int, int], float],
) -> dict[tuple[int, int], float]:
    coefficients: dict[tuple[int, int], float] = {}
    for key, value in zernike_coefficients.items():
        if (
            not isinstance(key, tuple)
            or len(key) != 2
            or not all(isinstance(index, int) for index in key)
        ):
            raise ValueError("Zernike coefficient key must be a tuple[int, int]")
        coefficient = float(value)
        if not math.isfinite(coefficient):
            raise ValueError("Zernike coefficient values must be finite")
        coefficients[key] = coefficient
    return coefficients


def _resolve_image_dx_arcmin(
    target_id: str,
    image_samples: int,
    image_dx_arcmin: float | None,
    *,
    entrance_pupil_diameter_mm: float,
    wavelength_nm: float,
) -> float:
    """Resolve omitted angular sampling defaults."""

    if image_dx_arcmin is not _DEFAULT_IMAGE_DX_ARCMIN_SENTINEL and image_dx_arcmin is not None:
        return image_dx_arcmin
    if target_id in {"snellen_e_20_20", "snellen_e_20_20_inverted"}:
        target_height_px = round(image_samples * SNELLEN_E_DEFAULT_IMAGE_HEIGHT_FRACTION)
        block_px = max(1, round(target_height_px / 5))
        return 1 / block_px
    if target_id in {"logmar_chart", "logmar_chart_inverted"}:
        return LOGMAR_CHART_WIDEST_ROW_ARCMIN / (
            image_samples * LOGMAR_CHART_DEFAULT_IMAGE_WIDTH_FRACTION
        )
    if target_id == "jupiter":
        target_diameter_px = round(
            image_samples * JUPITER_502NM_DEFAULT_IMAGE_DIAMETER_FRACTION
        )
        return JUPITER_502NM_DIAMETER_ARCMIN / target_diameter_px
    if target_id == "point_source":
        return _point_source_image_dx_arcmin(
            aperture_diameter_mm=entrance_pupil_diameter_mm,
            wavelength_nm=wavelength_nm,
        )
    if target_id == "wide_point_source":
        return WIDE_POINT_SOURCE_SAMPLING_MULTIPLIER * _point_source_image_dx_arcmin(
            aperture_diameter_mm=entrance_pupil_diameter_mm,
            wavelength_nm=wavelength_nm,
        )
    return DEFAULT_IMAGE_DX_ARCMIN


def _point_source_image_dx_arcmin(
    *,
    aperture_diameter_mm: float,
    wavelength_nm: float,
) -> float:
    airy_diameter_arcmin = math.degrees(
        2 * 1.22 * (wavelength_nm * 1e-6) / aperture_diameter_mm
    ) * 60
    return airy_diameter_arcmin / POINT_SOURCE_AIRY_DIAMETER_PX


def _angular_dx_to_image_dx_um(
    effective_focal_length_mm: float,
    image_dx_arcmin: float,
) -> float:
    """Convert angular image sampling to prysm focal-plane spacing."""

    return effective_focal_length_mm * 1_000 * math.tan(math.radians(image_dx_arcmin / 60))


def _suppress_psf_replicas(
    psf: np.ndarray,
    *,
    wavelength_nm: float,
    effective_focal_length_mm: float,
    pupil_dx_mm: float,
    image_dx_um: float,
) -> np.ndarray:
    """Remove off-axis PSF replicas caused by sampled pupil propagation."""

    wavelength_mm = wavelength_nm / 1_000_000
    replica_spacing_px = (
        wavelength_mm
        * effective_focal_length_mm
        / pupil_dx_mm
        / (image_dx_um / 1_000)
    )
    rows, columns = psf.shape
    if replica_spacing_px >= min(rows, columns):
        return psf

    half_width = max(1, math.floor(replica_spacing_px / 2) - 1)
    y_center = rows // 2
    x_center = columns // 2
    filtered = np.zeros_like(psf)
    filtered[
        y_center - half_width : y_center + half_width + 1,
        x_center - half_width : x_center + half_width + 1,
    ] = psf[
        y_center - half_width : y_center + half_width + 1,
        x_center - half_width : x_center + half_width + 1,
    ]
    return filtered


def _validate_positive_finite(value: float, name: str) -> None:
    """Validate that a numeric value is finite and greater than zero."""

    if not math.isfinite(float(value)) or value <= 0:
        raise ValueError(f"{name} must be positive and finite")


def _validate_positive_int(value: int, name: str) -> None:
    """Validate that a value is a positive integer."""

    if not isinstance(value, int) or value <= 0:
        raise ValueError(f"{name} must be a positive integer")
