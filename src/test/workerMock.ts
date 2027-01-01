import type { WorkerClient } from '../workers/client';
import type {
  ApertureMaskResult,
  ComparisonDiagnosticsResult,
  ConvolvedImageInput,
  ConvolvedImageResult,
  OpticsWorkerApi,
  WorkerDiagnostics
} from '../workers/types';

export function createMockWorkerClient(
  overrides: Partial<OpticsWorkerApi> = {}
): WorkerClient {
  const diagnostics: WorkerDiagnostics = {
    status: 'ready',
    message: 'Mock worker ready',
    pyodideVersion: '0.29.3'
  };

  const api: OpticsWorkerApi = {
    async initialize() {
      return diagnostics;
    },
    async getStatus() {
      return diagnostics;
    },
    async computeConvolvedImage(
      input: ConvolvedImageInput
    ): Promise<ConvolvedImageResult> {
      return {
        imageUrl: `data:image/png;base64,${window.btoa(input.targetId)}`,
        psfImageUrl: `data:image/png;base64,${window.btoa(`${input.targetId}-psf`)}`,
        wavefrontImageUrl: `data:image/png;base64,${window.btoa(`${input.targetId}-wavefront`)}`,
        mtfImageUrl: `data:image/png;base64,${window.btoa(`${input.targetId}-mtf`)}`,
        diagnostics
      };
    },
    async renderComparisonDiagnostics(): Promise<ComparisonDiagnosticsResult> {
      const createImages = (systemId: string) => ({
        wavefrontImageUrl: `data:image/png;base64,${window.btoa(`shared-wavefront-${systemId}`)}`,
        mtfImageUrl: `data:image/png;base64,${window.btoa(`shared-mtf-${systemId}`)}`
      });

      return { A: createImages('A'), B: createImages('B') };
    },
    async renderApertureMask(): Promise<ApertureMaskResult> {
      return {
        imageUrl: `data:image/png;base64,${window.btoa('aperture-mask')}`,
        diagnostics
      };
    },
    ...overrides
  };

  return {
    api,
    dispose() {}
  } as WorkerClient;
}
