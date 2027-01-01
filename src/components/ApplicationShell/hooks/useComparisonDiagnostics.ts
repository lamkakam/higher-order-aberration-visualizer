import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SystemId } from '../../../types/domain';
import type { WorkerClient } from '../../../workers/client';
import type { ComparisonDiagnosticsResult, ConvolvedImageResult } from '../../../workers/types';
import type { ConvolvedImageState } from './useConvolvedImage';

interface UseComparisonDiagnosticsOptions {
  readonly client: WorkerClient;
  readonly enabled: boolean;
  readonly images: Readonly<Record<SystemId, ConvolvedImageState>>;
}

export interface DiagnosticImages {
  readonly wavefrontImageUrl?: string;
  readonly mtfImageUrl?: string;
  readonly error?: string;
}

interface RenderedDiagnostics {
  readonly source: Readonly<Record<SystemId, ConvolvedImageResult>>;
  readonly images?: ComparisonDiagnosticsResult;
  readonly error?: string;
}

/**
 * Renders the wavefront maps and MTF plots of two systems on shared scales once both are
 * simulated. Returns no image for a system while only its own scale would be available.
 */
export function useComparisonDiagnostics({
  client,
  enabled,
  images
}: UseComparisonDiagnosticsOptions) {
  const { t } = useTranslation();
  const [rendered, setRendered] = useState<RenderedDiagnostics | undefined>(undefined);
  const resultA = images.A.result;
  const resultB = images.B.result;
  const isSettled = [images.A, images.B].every(({ isLoading, error }) => !isLoading && !error);

  useEffect(() => {
    if (!enabled || !isSettled || !resultA || !resultB) {
      return undefined;
    }

    let cancelled = false;
    const source = { A: resultA, B: resultB };
    client.api
      .renderComparisonDiagnostics()
      .then((nextImages) => {
        if (!cancelled) {
          setRendered({ source, images: nextImages });
        }
      })
      .catch((caughtError) => {
        if (!cancelled) {
          setRendered({
            source,
            error: caughtError instanceof Error ? caughtError.message : t('status.simulationFailed')
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [client, enabled, isSettled, resultA, resultB, t]);

  return function getDiagnosticImages(systemId: SystemId): DiagnosticImages {
    const own = images[systemId];
    const otherId = systemId === 'A' ? 'B' : 'A';
    const other = images[otherId];

    if (!enabled || other.error) {
      return {
        wavefrontImageUrl: own.result?.wavefrontImageUrl,
        mtfImageUrl: own.result?.mtfImageUrl
      };
    }

    // Keep the previous image while the other system is recalculated and hidden.
    if (
      rendered?.source[systemId] === own.result &&
      (other.isLoading || rendered?.source[otherId] === other.result)
    ) {
      return { ...rendered?.images?.[systemId], error: rendered?.error };
    }

    return {};
  };
}
