/// <reference lib="webworker" />

import { expose } from 'comlink';
import type { PyodideInterface } from 'pyodide';
import type { PyProxy } from 'pyodide/ffi';
import packageInitSource from '../hoa_visualizer_utils/__init__.py?raw';
import renderingInitSource from '../hoa_visualizer_utils/rendering/__init__.py?raw';
import apertureMaskSource from '../hoa_visualizer_utils/rendering/aperture_mask.py?raw';
import convolvedImageSource from '../hoa_visualizer_utils/rendering/convolved_image.py?raw';
import mtfSource from '../hoa_visualizer_utils/rendering/mtf.py?raw';
import psfSource from '../hoa_visualizer_utils/rendering/psf.py?raw';
import scaleBarSource from '../hoa_visualizer_utils/rendering/scale_bar.py?raw';
import wavefrontSource from '../hoa_visualizer_utils/rendering/wavefront.py?raw';
import jupiter502nmAssetUrl from '../hoa_visualizer_utils/simulation/assets/jupiter_502nm.npz?url';
import jupiter658nmAssetUrl from '../hoa_visualizer_utils/simulation/assets/jupiter_658nm.npz?url';
import jupiter395nmAssetUrl from '../hoa_visualizer_utils/simulation/assets/jupiter_395nm.npz?url';
import simulationAssetsInitSource from '../hoa_visualizer_utils/simulation/assets/__init__.py?raw';
import simulationInitSource from '../hoa_visualizer_utils/simulation/__init__.py?raw';
import apertureSource from '../hoa_visualizer_utils/simulation/aperture.py?raw';
import computeSource from '../hoa_visualizer_utils/simulation/compute.py?raw';
import modelsSource from '../hoa_visualizer_utils/simulation/models.py?raw';
import targetsSource from '../hoa_visualizer_utils/simulation/targets.py?raw';
import utilsInitSource from '../hoa_visualizer_utils/utils/__init__.py?raw';
import figuresSource from '../hoa_visualizer_utils/utils/figures.py?raw';
import type { ApertureSettings, SystemId } from '../types/domain';
import { resolvePublicAssetPath } from '../publicAssetUrls';
import { loadPatchedPyodideModule } from './pyodideModule';
import type {
  ApertureMaskResult,
  ComparisonDiagnosticsResult,
  ConvolvedImageInput,
  ConvolvedImageResult,
  OpticsWorkerApi,
  WorkerDiagnostics,
  WorkerDiagnosticsMessageKey
} from './types';

const pyodidePackageBaseUrl = 'https://cdn.jsdelivr.net/pyodide/v0.29.3/full/';
const pyodideIndexUrl = import.meta.env.DEV
  ? resolvePublicAssetPath('/node_modules/pyodide/')
  : pyodidePackageBaseUrl;
const prysmWheelUrl = resolvePublicAssetPath('/pyodide/prysm-0.21.1-py2.py3-none-any.whl');
const pythonPackageRoot = '/home/pyodide';
const pythonSources = [
  ['hoa_visualizer_utils/__init__.py', packageInitSource],
  ['hoa_visualizer_utils/rendering/__init__.py', renderingInitSource],
  ['hoa_visualizer_utils/rendering/aperture_mask.py', apertureMaskSource],
  ['hoa_visualizer_utils/rendering/convolved_image.py', convolvedImageSource],
  ['hoa_visualizer_utils/rendering/mtf.py', mtfSource],
  ['hoa_visualizer_utils/rendering/psf.py', psfSource],
  ['hoa_visualizer_utils/rendering/scale_bar.py', scaleBarSource],
  ['hoa_visualizer_utils/rendering/wavefront.py', wavefrontSource],
  ['hoa_visualizer_utils/simulation/__init__.py', simulationInitSource],
  ['hoa_visualizer_utils/simulation/assets/__init__.py', simulationAssetsInitSource],
  ['hoa_visualizer_utils/simulation/aperture.py', apertureSource],
  ['hoa_visualizer_utils/simulation/compute.py', computeSource],
  ['hoa_visualizer_utils/simulation/models.py', modelsSource],
  ['hoa_visualizer_utils/simulation/targets.py', targetsSource],
  ['hoa_visualizer_utils/utils/__init__.py', utilsInitSource],
  ['hoa_visualizer_utils/utils/figures.py', figuresSource]
] as const;
const pythonAssets = [
  [
    'hoa_visualizer_utils/simulation/assets/jupiter_658nm.npz',
    jupiter658nmAssetUrl
  ],
  [
    'hoa_visualizer_utils/simulation/assets/jupiter_502nm.npz',
    jupiter502nmAssetUrl
  ],
  [
    'hoa_visualizer_utils/simulation/assets/jupiter_395nm.npz',
    jupiter395nmAssetUrl
  ]
] as const;

let pyodide: PyodideInterface | undefined;
let diagnostics: WorkerDiagnostics = {
  status: 'idle',
  message: 'Worker idle',
  messageKey: 'status.worker.idle'
};
let initializationPromise: Promise<void> | undefined;
const comparedSystemGlobals: Partial<Record<SystemId, PyProxy>> = {};

function initialize(): Promise<WorkerDiagnostics> {
  if (diagnostics.status === 'ready' || diagnostics.status === 'initializing') {
    return Promise.resolve(diagnostics);
  }

  diagnostics = {
    status: 'initializing',
    message: 'Starting worker',
    messageKey: 'status.worker.starting',
    progressPercent: 0
  };

  initializationPromise ??= Promise.resolve().then(initializePyodide);

  return Promise.resolve(diagnostics);
}

async function initializePyodide(): Promise<void> {
  try {
    setDiagnostics('initializing', 'Loading Pyodide', 'status.worker.loadingPyodide', 20);
    const { loadPyodide } = await import('pyodide');
    // Not pyodideIndexUrl: the Vite dev server injects imports that fail from a blob URL.
    await loadPatchedPyodideModule(pyodidePackageBaseUrl);
    const nextPyodide = await loadPyodide({
      indexURL: pyodideIndexUrl,
      packageBaseUrl: pyodidePackageBaseUrl
    });
    pyodide = nextPyodide;
    setDiagnostics(
      'initializing',
      'Loading Python packages',
      'status.worker.loadingPythonPackages',
      45
    );
    await nextPyodide.loadPackage([
      'micropip',
      'numpy',
      'scipy',
      'matplotlib',
      'setuptools'
    ]);
    setDiagnostics(
      'initializing',
      'Loading bundled Python sources and assets',
      'status.worker.loadingBundledSources',
      65
    );
    await loadPythonSources(nextPyodide);
    setDiagnostics('initializing', 'Installing prysm', 'status.worker.installingPrysm', 85);
    const installGlobals = nextPyodide.toPy({
      prysm_wheel_url: prysmWheelUrl,
      python_package_root: pythonPackageRoot
    });
    await nextPyodide.runPythonAsync(
      `
import sys
import micropip

if python_package_root not in sys.path:
    sys.path.insert(0, python_package_root)

await micropip.install(prysm_wheel_url, deps=False)
`,
      { globals: installGlobals }
    );
    setDiagnostics('ready', 'Pyodide ready', 'status.worker.ready', 100, nextPyodide.version);
  } catch (error) {
    const nextDiagnostics: WorkerDiagnostics = {
      status: 'error',
      message: error instanceof Error ? error.message : 'Pyodide failed to initialize',
      progressPercent: diagnostics.progressPercent
    };
    if (!(error instanceof Error)) {
      nextDiagnostics.messageKey = 'status.worker.failed';
    }
    diagnostics = nextDiagnostics;
  }
}

async function getStatus(): Promise<WorkerDiagnostics> {
  return diagnostics;
}

async function computeConvolvedImage(
  input: ConvolvedImageInput
): Promise<ConvolvedImageResult> {
  await ensureInitialized();
  if (!pyodide || diagnostics.status !== 'ready') {
    throw new Error(diagnostics.message);
  }

  const globals = pyodide.toPy({
    aperture_settings: input.apertureSettings,
    aperture_diameter_mm: input.apertureDiameterMm,
    sampling_aperture_diameter_mm: input.samplingApertureDiameterMm ?? input.apertureDiameterMm,
    diagnostic_wavelength_nm: input.diagnosticWavelengthNm,
    show_scale_bar: input.showScaleBar,
    target_id: input.targetId,
    spectral_mode: input.spectralMode,
    wavelength_weights: input.wavelengthWeights,
    fwhm_seeing_arcsec: input.fwhmSeeingArcsec ?? 0,
    seeing_exposure: input.seeingExposure ?? 'long',
    seeing_seed: input.seeingSeed ?? 0,
    zernike_coefficients_by_wavelength_input: input.zernikeCoefficientsByWavelength,
    wavefront_legend_unit: input.wavefrontLegendUnit,
  });

  const simulationSource = `
from hoa_visualizer_utils.simulation.compute import compute_simulation
from hoa_visualizer_utils.simulation.aperture import ApertureSpec

zernike_coefficients_by_wavelength = [
    {
        tuple(int(index) for index in key.split(",")): float(value)
        for key, value in scoped_coefficients.items()
    }
    for _wavelength, scoped_coefficients in zernike_coefficients_by_wavelength_input
]
aperture = ApertureSpec(
    shape=str(aperture_settings["shape"]),
    rotation_degrees=float(aperture_settings["rotationDegrees"]),
    central_obstruction_shape=str(aperture_settings["centralObstructionShape"]),
    central_obstruction_rotation_degrees=float(aperture_settings["centralObstructionRotationDegrees"]),
    central_obstruction_ratio=float(aperture_settings["centralObstructionRatio"]),
    spider_vane_count=float(aperture_settings["spiderVaneCount"]),
    spider_vane_width_ratio=float(aperture_settings["spiderVaneWidthRatio"]),
    spider_vane_rotation_degrees=float(aperture_settings["spiderVaneRotationDegrees"]),
    gaussian_apodization_enabled=bool(aperture_settings["gaussianApodizationEnabled"]),
    gaussian_apodization_sigma_ratio=float(aperture_settings["gaussianApodizationSigmaRatio"]),
)
simulation = compute_simulation(
    entrance_pupil_diameter_mm=float(aperture_diameter_mm),
    wavelength_weights=wavelength_weights,
    zernike_coefficients_by_wavelength=zernike_coefficients_by_wavelength,
    target_id=str(target_id),
    pupil_samples=256,
    image_samples=512,
    aperture=aperture,
    diagnostic_wavelength_nm=float(diagnostic_wavelength_nm),
    fwhm_seeing_arcsec=float(fwhm_seeing_arcsec),
    seeing_exposure=str(seeing_exposure),
    seeing_seed=int(seeing_seed),
    sampling_aperture_diameter_mm=float(sampling_aperture_diameter_mm),
)
`;

  await pyodide.runPythonAsync(simulationSource, { globals });
  comparedSystemGlobals[input.systemId ?? 'A'] = globals;

  const imageBytes = await renderSimulationImage(
    globals,
    'from hoa_visualizer_utils.rendering.convolved_image import render_convolved_image\nrender_convolved_image(simulation, show_scale_bar=bool(show_scale_bar), display_scale="perceptual")'
  );
  const psfImageBytes = await renderSimulationImage(
    globals,
    'from hoa_visualizer_utils.rendering.psf import render_psf\nrender_psf(simulation, show_scale_bar=bool(show_scale_bar))'
  );
  const wavefrontImageBytes = await renderSimulationImage(
    globals,
    'from hoa_visualizer_utils.rendering.wavefront import render_wavefront\nrender_wavefront(simulation, unit=str(wavefront_legend_unit))'
  );
  const mtfImageBytes = await renderSimulationImage(
    globals,
    'from hoa_visualizer_utils.rendering.mtf import render_mtf\nrender_mtf(simulation)'
  );

  return {
    imageUrl: toPngDataUrl(imageBytes),
    psfImageUrl: toPngDataUrl(psfImageBytes),
    wavefrontImageUrl: toPngDataUrl(wavefrontImageBytes),
    mtfImageUrl: toPngDataUrl(mtfImageBytes),
    diagnostics
  };
}

async function renderComparisonDiagnostics(): Promise<ComparisonDiagnosticsResult> {
  const { A, B } = comparedSystemGlobals;
  if (!pyodide || !A || !B) {
    throw new Error('Both systems must be simulated before rendering their diagnostics');
  }

  const globals = pyodide.toPy({
    system_globals: { A, B }
  });
  await pyodide.runPythonAsync(
    `
from hoa_visualizer_utils.rendering.mtf import render_mtf
from hoa_visualizer_utils.rendering.wavefront import render_wavefront, shared_wavefront_range_nm

simulations = {
    system_id: scoped_globals["simulation"]
    for system_id, scoped_globals in system_globals.items()
}
range_nm = shared_wavefront_range_nm(simulations.values())
reference_aperture_diameter_mm = max(
    simulation.inputs.entrance_pupil_diameter_mm for simulation in simulations.values()
)
`,
    { globals }
  );
  const renderSystem = async (systemId: SystemId) => ({
    wavefrontImageUrl: toPngDataUrl(
      await renderSimulationImage(
        globals,
        `render_wavefront(simulations["${systemId}"], unit=str(system_globals["${systemId}"]["wavefront_legend_unit"]), range_nm=range_nm)`
      )
    ),
    mtfImageUrl: toPngDataUrl(
      await renderSimulationImage(
        globals,
        `render_mtf(simulations["${systemId}"], reference_aperture_diameter_mm=reference_aperture_diameter_mm)`
      )
    )
  });

  return { A: await renderSystem('A'), B: await renderSystem('B') };
}

async function renderApertureMask(input: ApertureSettings): Promise<ApertureMaskResult> {
  await ensureInitialized();
  if (!pyodide || diagnostics.status !== 'ready') {
    throw new Error(diagnostics.message);
  }

  const globals = pyodide.toPy({
    aperture_settings: input
  });
  const imageBytes = await renderSimulationImage(
    globals,
    `
from hoa_visualizer_utils.rendering.aperture_mask import render_aperture_mask
from hoa_visualizer_utils.simulation.aperture import ApertureSpec

aperture = ApertureSpec(
    shape=str(aperture_settings["shape"]),
    rotation_degrees=float(aperture_settings["rotationDegrees"]),
    central_obstruction_shape=str(aperture_settings["centralObstructionShape"]),
    central_obstruction_rotation_degrees=float(aperture_settings["centralObstructionRotationDegrees"]),
    central_obstruction_ratio=float(aperture_settings["centralObstructionRatio"]),
    spider_vane_count=float(aperture_settings["spiderVaneCount"]),
    spider_vane_width_ratio=float(aperture_settings["spiderVaneWidthRatio"]),
    spider_vane_rotation_degrees=float(aperture_settings["spiderVaneRotationDegrees"]),
    gaussian_apodization_enabled=bool(aperture_settings["gaussianApodizationEnabled"]),
    gaussian_apodization_sigma_ratio=float(aperture_settings["gaussianApodizationSigmaRatio"]),
)
render_aperture_mask(aperture)
`
  );

  return {
    imageUrl: toPngDataUrl(imageBytes),
    diagnostics
  };
}

const api: OpticsWorkerApi = {
  initialize,
  getStatus,
  computeConvolvedImage,
  renderComparisonDiagnostics,
  renderApertureMask
};

expose(api);

async function renderSimulationImage(
  globals: PyProxy,
  source: string
): Promise<Uint8Array> {
  if (!pyodide) {
    throw new Error('Pyodide is not initialized');
  }

  return (await pyodide.runPythonAsync(source, { globals })) as Uint8Array;
}

async function ensureInitialized(): Promise<void> {
  if (diagnostics.status === 'ready') {
    return;
  }
  if (!initializationPromise) {
    diagnostics = {
      status: 'initializing',
      message: 'Starting worker',
      messageKey: 'status.worker.starting',
      progressPercent: 0
    };
    initializationPromise = Promise.resolve().then(initializePyodide);
  }
  await initializationPromise;
}

function toPngDataUrl(bytes: Uint8Array): string {
  return `data:image/png;base64,${bytesToBase64(bytes)}`;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }
  return btoa(binary);
}

function setDiagnostics(
  status: WorkerDiagnostics['status'],
  message: string,
  messageKey: WorkerDiagnosticsMessageKey,
  progressPercent: number,
  pyodideVersion?: string
): void {
  const nextDiagnostics: WorkerDiagnostics = {
    status,
    message,
    messageKey,
    progressPercent
  };
  if (pyodideVersion !== undefined) {
    nextDiagnostics.pyodideVersion = pyodideVersion;
  }

  diagnostics = nextDiagnostics;
}

async function loadPythonSources(nextPyodide: PyodideInterface): Promise<void> {
  const directories = new Set<string>();

  for (const [relativePath] of pythonSources) {
    const directory = relativePath.split('/').slice(0, -1).join('/');
    directories.add(`${pythonPackageRoot}/${directory}`);
  }
  for (const [relativePath] of pythonAssets) {
    const directory = relativePath.split('/').slice(0, -1).join('/');
    directories.add(`${pythonPackageRoot}/${directory}`);
  }

  for (const directory of directories) {
    nextPyodide.FS.mkdirTree(directory);
  }

  for (const [relativePath, source] of pythonSources) {
    nextPyodide.FS.writeFile(`${pythonPackageRoot}/${relativePath}`, source);
  }
  for (const [relativePath, assetUrl] of pythonAssets) {
    const response = await fetch(assetUrl);
    const bytes = new Uint8Array(await response.arrayBuffer());
    nextPyodide.FS.writeFile(`${pythonPackageRoot}/${relativePath}`, bytes);
  }
}
