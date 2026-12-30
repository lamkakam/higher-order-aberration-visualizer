import { describe, expect, it } from 'vitest';
import {
  approximateStrehlRatio,
  calculateDOverR0FromFwhmSeeing,
  computeRmsWavefrontError,
  createDefaultZernikeCoefficients,
  formatApproximateStrehlRatio
} from '../simulationConfig';

describe('Strehl ratio helpers', () => {
  it('formats all-zero coefficients as 100.0%', () => {
    expect(formatApproximateStrehlRatio(createDefaultZernikeCoefficients())).toBe(
      'Approx. Strehl Ratio (excluding seeing): 100.0%'
    );
  });

  it('uses the Marechal approximation for one coefficient', () => {
    const coefficients = createDefaultZernikeCoefficients();
    coefficients['4,0'] = 0.1;

    expect(approximateStrehlRatio(coefficients)).toBeCloseTo(
      Math.exp(-((2 * Math.PI * 0.1) ** 2))
    );
    expect(formatApproximateStrehlRatio(coefficients)).toBe('Approx. Strehl Ratio (excluding seeing): 67.4%');
  });

  it('computes RMS wavefront error as root-sum-square', () => {
    const coefficients = createDefaultZernikeCoefficients();
    coefficients['3,-1'] = 0.1;
    coefficients['4,0'] = 0.2;

    expect(computeRmsWavefrontError(coefficients)).toBeCloseTo(Math.sqrt(0.1 ** 2 + 0.2 ** 2));
    expect(formatApproximateStrehlRatio(coefficients)).toBe('Approx. Strehl Ratio (excluding seeing): 13.9%');
  });
});

describe('FWHM seeing helper', () => {
  it('calculates D/r0 from aperture, seeing, and wavelength', () => {
    expect(
      calculateDOverR0FromFwhmSeeing({
        apertureDiameterMm: 6,
        fwhmSeeingArcsec: 1,
        wavelengthNm: 550
      })
    ).toBeCloseTo(6 / (0.20214 * 550));
  });

  it('returns zero D/r0 for zero seeing', () => {
    expect(
      calculateDOverR0FromFwhmSeeing({
        apertureDiameterMm: 6,
        fwhmSeeingArcsec: 0,
        wavelengthNm: 550
      })
    ).toBe(0);
  });

  it('scales D/r0 as wavelength to the -6/5 power', () => {
    const input = { apertureDiameterMm: 200, fwhmSeeingArcsec: 1 };
    const reference = calculateDOverR0FromFwhmSeeing({ ...input, wavelengthNm: 550 });

    expect(calculateDOverR0FromFwhmSeeing({ ...input, wavelengthNm: 656 }) / reference).toBeCloseTo(
      (656 / 550) ** (-6 / 5)
    );
  });
});
