export const supportedTargetIds = [
  'snellen_e_20_20',
  'snellen_e_20_20_inverted',
  'logmar_chart',
  'logmar_chart_inverted',
  'jupiter',
  'point_source',
  'wide_point_source',
  'siemensstar',
  'slantededge',
  'tiltedsquare'
] as const;

export type SupportedTargetId = (typeof supportedTargetIds)[number];

export type ZernikeCoefficientKey = `${number},${number}`;
export type WavefrontLegendUnit = 'wave' | 'micron';
export type AdvancedDiagnosticImage = 'wavefront_map' | 'mtf';
export type SpectralMode = 'monochromatic' | 'polychromatic';
export type SystemId = 'A' | 'B';
export type SeeingExposure = 'long' | 'short';
export type ApertureShape = 'circle' | 'square' | 'regular_hexagon';

export interface ApertureSettings {
  shape: ApertureShape;
  rotationDegrees: number;
  centralObstructionShape: ApertureShape;
  centralObstructionRotationDegrees: number;
  centralObstructionRatio: number;
  spiderVaneCount: number;
  spiderVaneWidthRatio: number;
  spiderVaneRotationDegrees: number;
  gaussianApodizationEnabled: boolean;
  gaussianApodizationSigmaRatio: number;
}
