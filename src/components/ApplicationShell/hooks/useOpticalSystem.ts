import { useCallback, useState } from 'react';
import type {
  ApertureSettings,
  SeeingExposure,
  SpectralMode,
  ZernikeCoefficientKey
} from '../../../types/domain';
import { createDefaultZernikeCoefficients } from '../../lib/simulationConfig';
import {
  createDefaultZernikeCoefficientsByWavelength,
  defaultApertureDiameterMm,
  defaultApertureSettings,
  spectralWavelengths,
  type SpectralWavelength,
  type ZernikeCoefficientsByWavelength
} from '../lib/defaults';

export interface OpticalSystemState {
  readonly apertureDiameterMm: number;
  readonly apertureSettings: ApertureSettings;
  readonly fwhmSeeingArcsec: number;
  readonly seeingExposure: SeeingExposure;
  readonly seeingSeed: number;
  readonly syncWavelengthCoefficients: boolean;
  readonly zernikeCoefficientsByWavelength: ZernikeCoefficientsByWavelength;
}

export type OpticalSystem = ReturnType<typeof useOpticalSystem>;

function createDefaultOpticalSystemState(): OpticalSystemState {
  return {
    apertureDiameterMm: defaultApertureDiameterMm,
    apertureSettings: defaultApertureSettings,
    fwhmSeeingArcsec: 0,
    seeingExposure: 'long',
    seeingSeed: 0,
    syncWavelengthCoefficients: true,
    zernikeCoefficientsByWavelength: createDefaultZernikeCoefficientsByWavelength()
  };
}

export function useOpticalSystem(effectiveSpectralMode: SpectralMode) {
  const [state, setState] = useState(createDefaultOpticalSystemState);

  const update = useCallback((patch: Partial<OpticalSystemState>) => {
    setState((current) => ({ ...current, ...patch }));
  }, []);

  const patchZernikeCoefficients = useCallback(
    (
      patches: Partial<
        Record<SpectralWavelength, Partial<Record<ZernikeCoefficientKey, number>>>
      >
    ) => {
      setState((current) => {
        const nextValues = { ...current.zernikeCoefficientsByWavelength };

        for (const wavelength of spectralWavelengths) {
          const coefficients = patches[wavelength];
          if (coefficients !== undefined) {
            nextValues[wavelength] = {
              ...nextValues[wavelength],
              ...coefficients
            } as (typeof nextValues)[typeof wavelength];
          }
        }

        return { ...current, zernikeCoefficientsByWavelength: nextValues };
      });
    },
    []
  );

  const isSyncingWavelengths =
    effectiveSpectralMode === 'polychromatic' && state.syncWavelengthCoefficients;
  const updateZernikeCoefficient = useCallback(
    (wavelength: SpectralWavelength, key: ZernikeCoefficientKey, value: number) => {
      const patch = { [key]: value };
      patchZernikeCoefficients(
        isSyncingWavelengths ? { 550: patch, 656: patch, 486: patch } : { [wavelength]: patch }
      );
    },
    [isSyncingWavelengths, patchZernikeCoefficients]
  );

  const resetZernikeCoefficients = useCallback((wavelength: SpectralWavelength) => {
    setState((current) => ({
      ...current,
      zernikeCoefficientsByWavelength: {
        ...current.zernikeCoefficientsByWavelength,
        [wavelength]: createDefaultZernikeCoefficients()
      }
    }));
  }, []);

  const resetAllZernikeCoefficients = useCallback(() => {
    update({ zernikeCoefficientsByWavelength: createDefaultZernikeCoefficientsByWavelength() });
  }, [update]);

  const requestNewSeeingSnapshot = useCallback(() => {
    setState((current) => ({ ...current, seeingSeed: current.seeingSeed + 1 }));
  }, []);

  return {
    state,
    update,
    patchZernikeCoefficients,
    updateZernikeCoefficient,
    resetZernikeCoefficients,
    resetAllZernikeCoefficients,
    requestNewSeeingSnapshot
  };
}
