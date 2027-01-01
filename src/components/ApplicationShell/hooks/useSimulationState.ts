import { useCallback, useMemo, useState } from 'react';
import { useWorkerClient } from '../../../hooks/useWorkerClient';
import type {
  AdvancedDiagnosticImage,
  ApertureSettings,
  SpectralMode,
  SupportedTargetId,
  SystemId,
  WavefrontLegendUnit,
  ZernikeCoefficientKey
} from '../../../types/domain';
import type { WorkerClient } from '../../../workers/client';
import type { ConvolvedImageInput } from '../../../workers/types';
import type { DisplayMode } from '../../SettingsDrawer';
import {
  defaultTargetId,
  isPointSourceTarget,
  spectralWavelengths,
  type SpectralWavelength
} from '../lib/defaults';
import { type DiagnosticImages, useComparisonDiagnostics } from './useComparisonDiagnostics';
import { type ConvolvedImageState, useConvolvedImage } from './useConvolvedImage';
import { type OpticalSystem, type OpticalSystemState, useOpticalSystem } from './useOpticalSystem';

interface UseSimulationStateOptions {
  readonly displayMode: DisplayMode;
  readonly workerClient?: WorkerClient;
}

interface ZernikeWebMcpUpdate {
  readonly apertureDiameterMm: number;
  readonly coefficientsByWavelength: Partial<
    Record<SpectralWavelength, Partial<Record<ZernikeCoefficientKey, number>>>
  >;
  readonly enablePolychromatic: boolean;
}

export interface SimulatedSystem extends OpticalSystem {
  readonly id: SystemId;
  readonly image: ConvolvedImageState;
  readonly diagnosticImages: DiagnosticImages;
}

type SharedInput = Pick<
  ConvolvedImageInput,
  'diagnosticWavelengthNm' | 'showScaleBar' | 'spectralMode' | 'targetId' | 'wavefrontLegendUnit'
> & {
  readonly displayMode: DisplayMode;
  readonly simulationWavelengths: readonly SpectralWavelength[];
};

export function useSimulationState({
  displayMode,
  workerClient
}: UseSimulationStateOptions) {
  const { client, diagnostics, setDiagnostics } = useWorkerClient(workerClient);
  const [showScaleBar, setShowScaleBar] = useState(false);
  const [spectralMode, setSpectralMode] = useState<SpectralMode>('monochromatic');
  const [selectedWavelength, setSelectedWavelength] = useState<SpectralWavelength>(550);
  const [wavefrontLegendUnit, setWavefrontLegendUnit] =
    useState<WavefrontLegendUnit>('wave');
  const [advancedDiagnosticImage, setAdvancedDiagnosticImage] =
    useState<AdvancedDiagnosticImage>('wavefront_map');
  const [targetId, setTargetId] = useState<SupportedTargetId>(defaultTargetId);
  const [isComparing, setIsComparing] = useState(false);
  const [hasCompared, setHasCompared] = useState(false);

  const isWorkerInitializing = diagnostics.status === 'initializing';
  const effectiveSpectralMode: SpectralMode =
    displayMode === 'advanced' ? spectralMode : 'monochromatic';
  const isPolychromatic = effectiveSpectralMode === 'polychromatic';
  const systemA = useOpticalSystem(effectiveSpectralMode);
  const systemB = useOpticalSystem(effectiveSpectralMode);

  const diagnosticWavelengthNm = isPolychromatic ? selectedWavelength : 550;
  const sharedInput = useMemo<SharedInput>(
    () => ({
      diagnosticWavelengthNm,
      displayMode,
      showScaleBar,
      simulationWavelengths: isPolychromatic ? spectralWavelengths : [550],
      spectralMode: effectiveSpectralMode,
      targetId,
      wavefrontLegendUnit
    }),
    [
      diagnosticWavelengthNm,
      displayMode,
      effectiveSpectralMode,
      isPolychromatic,
      showScaleBar,
      targetId,
      wavefrontLegendUnit
    ]
  );
  // Compared point sources share the field of view of the smaller aperture.
  const samplingApertureDiameterMm =
    isComparing && isPointSourceTarget(targetId)
      ? Math.min(systemA.state.apertureDiameterMm, systemB.state.apertureDiameterMm)
      : undefined;
  const images = {
    A: useConvolvedImage({
      client,
      enabled: true,
      input: useSimulationInput('A', systemA.state, sharedInput, samplingApertureDiameterMm),
      setDiagnostics
    }),
    B: useConvolvedImage({
      client,
      enabled: isComparing,
      input: useSimulationInput('B', systemB.state, sharedInput, samplingApertureDiameterMm),
      setDiagnostics
    })
  };
  const getDiagnosticImages = useComparisonDiagnostics({
    client,
    enabled: isComparing && displayMode === 'advanced',
    images
  });

  const createSimulatedSystem = (id: SystemId, system: OpticalSystem): SimulatedSystem => ({
    ...system,
    id,
    image: { ...images[id], isLoading: images[id].isLoading && !isWorkerInitializing },
    diagnosticImages: getDiagnosticImages(id)
  });
  const systems = [
    createSimulatedSystem('A', systemA),
    ...(isComparing ? [createSimulatedSystem('B', systemB)] : [])
  ];

  const copySystemAToB = useCallback(() => {
    systemB.update(systemA.state);
  }, [systemA.state, systemB.update]);

  const updateIsComparing = useCallback(
    (nextIsComparing: boolean) => {
      if (nextIsComparing && !hasCompared) {
        setHasCompared(true);
        copySystemAToB();
      }
      setIsComparing(nextIsComparing);
    },
    [copySystemAToB, hasCompared]
  );

  const updateSpectralMode = useCallback((nextMode: SpectralMode) => {
    setSpectralMode(nextMode);
    if (nextMode === 'polychromatic') {
      setSelectedWavelength(550);
    }
  }, []);

  const applyZernikeWebMcpUpdate = useCallback(
    (update: ZernikeWebMcpUpdate) => {
      systemA.update({ apertureDiameterMm: update.apertureDiameterMm });
      systemA.patchZernikeCoefficients(update.coefficientsByWavelength);

      if (update.enablePolychromatic) {
        updateSpectralMode('polychromatic');
      }
    },
    [systemA.patchZernikeCoefficients, systemA.update, updateSpectralMode]
  );

  const renderApertureMask = useCallback(
    (nextApertureSettings: ApertureSettings) =>
      client.api.renderApertureMask(nextApertureSettings),
    [client]
  );

  return {
    advancedDiagnosticImage,
    applyZernikeWebMcpUpdate,
    copySystemAToB,
    diagnosticWavelengthNm,
    diagnostics,
    isComparing,
    isPolychromatic,
    isWorkerInitializing,
    renderApertureMask,
    selectedWavelength,
    setAdvancedDiagnosticImage,
    setIsComparing: updateIsComparing,
    setSelectedWavelength,
    setShowScaleBar,
    setTargetId,
    setWavefrontLegendUnit,
    showScaleBar,
    simulationWavelengths: sharedInput.simulationWavelengths,
    spectralMode,
    systems,
    targetId,
    updateSpectralMode,
    wavefrontLegendUnit
  };
}

/** Builds a worker input whose identity changes only when one of the sent values changes. */
function useSimulationInput(
  systemId: SystemId,
  {
    apertureDiameterMm,
    apertureSettings,
    fwhmSeeingArcsec,
    seeingExposure,
    seeingSeed,
    zernikeCoefficientsByWavelength
  }: OpticalSystemState,
  sharedInput: SharedInput,
  samplingApertureDiameterMm = apertureDiameterMm
) {
  return useMemo<ConvolvedImageInput>(() => {
    const { displayMode, simulationWavelengths, ...input } = sharedInput;

    return {
      ...input,
      ...(systemId === 'B' ? { systemId } : {}),
      apertureSettings,
      apertureDiameterMm,
      ...(samplingApertureDiameterMm === apertureDiameterMm ? {} : { samplingApertureDiameterMm }),
      wavelengthWeights: simulationWavelengths.map((wavelength) => [wavelength, 1] as const),
      ...(displayMode === 'advanced' && fwhmSeeingArcsec > 0
        ? { fwhmSeeingArcsec, seeingExposure, seeingSeed }
        : {}),
      zernikeCoefficientsByWavelength: simulationWavelengths.map(
        (wavelength) => [wavelength, zernikeCoefficientsByWavelength[wavelength]] as const
      )
    };
  }, [
    apertureDiameterMm,
    apertureSettings,
    fwhmSeeingArcsec,
    samplingApertureDiameterMm,
    seeingExposure,
    seeingSeed,
    sharedInput,
    systemId,
    zernikeCoefficientsByWavelength
  ]);
}
