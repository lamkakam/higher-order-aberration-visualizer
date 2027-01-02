"""Wavefront rendering helpers."""

from __future__ import annotations

from typing import Iterable, Literal

import numpy as np
from matplotlib.ticker import ScalarFormatter

from hoa_visualizer_utils.simulation.models import OpticalSimulation
from hoa_visualizer_utils.utils.figures import (
    DEFAULT_FIGURE_SIZE_INCHES,
    ImageFormat,
    _figure_to_bytes,
    _load_pyplot,
)


def shared_wavefront_range_nm(
    simulations: Iterable[OpticalSimulation],
) -> tuple[float, float]:
    """Return the OPD range that covers the pupils of all simulations."""

    pupil_values = np.concatenate(
        [simulation.wavefront_nm[simulation.pupil_mask] for simulation in simulations]
    )
    return float(pupil_values.min()), float(pupil_values.max())


def render_wavefront(
    simulation: OpticalSimulation,
    *,
    image_format: ImageFormat = "png",
    unit: Literal["wave", "micron"] = "wave",
    range_nm: tuple[float, float] | None = None,
) -> bytes:
    """Render the wavefront OPD map, colored over ``range_nm`` if it is given."""

    plt = _load_pyplot()
    if unit == "wave":
        nm_per_unit = simulation.sampling.wavelength_nm
        label = "waves"
    elif unit == "micron":
        nm_per_unit = 1000
        label = "microns"
    else:
        raise ValueError(f"Unsupported wavefront unit: {unit}")

    masked_wavefront = np.where(
        simulation.pupil_mask,
        simulation.wavefront_nm / nm_per_unit,
        np.nan,
    )
    vmin, vmax = (
        (None, None) if range_nm is None else (value / nm_per_unit for value in range_nm)
    )
    fig, ax = plt.subplots(
        figsize=DEFAULT_FIGURE_SIZE_INCHES,
        constrained_layout=True,
    )
    image = ax.imshow(masked_wavefront, cmap="viridis", vmin=vmin, vmax=vmax)
    ax.set_axis_off()
    fig.colorbar(
        image,
        ax=ax,
        label=label,
        format=_WavefrontTickFormatter(),
    )
    return _figure_to_bytes(fig, image_format)


class _WavefrontTickFormatter(ScalarFormatter):
    def __init__(self) -> None:
        super().__init__(useMathText=True)

    def __call__(self, value: float, pos: int | None = None) -> str:
        if value != 0 and (abs(value) < 0.01 or abs(value) >= 1000):
            return _format_scientific_mathtext(value)
        return f"{value:g}"


def _format_scientific_mathtext(value: float) -> str:
    mantissa_text, exponent_text = f"{value:.0e}".split("e")
    mantissa = int(mantissa_text)
    exponent = int(exponent_text)
    if mantissa == 1:
        value_text = f"10^{{{exponent}}}"
    elif mantissa == -1:
        value_text = f"-10^{{{exponent}}}"
    else:
        value_text = f"{mantissa}\\times10^{{{exponent}}}"
    return f"$\\mathdefault{{{value_text}}}$"
