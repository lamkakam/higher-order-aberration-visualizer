import { type Dispatch, type SetStateAction, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { WorkerClient } from '../../../workers/client';
import type {
  ConvolvedImageInput,
  ConvolvedImageResult,
  WorkerDiagnostics
} from '../../../workers/types';
import { computeTimeoutMs, debounceMs } from '../lib/defaults';

interface UseConvolvedImageOptions {
  readonly client: WorkerClient;
  readonly enabled: boolean;
  /** Must keep its identity until a value in it changes. */
  readonly input: ConvolvedImageInput;
  readonly setDiagnostics: Dispatch<SetStateAction<WorkerDiagnostics>>;
}

export interface ConvolvedImageState {
  readonly result: ConvolvedImageResult | undefined;
  readonly isLoading: boolean;
  readonly error: string | undefined;
}

export function useConvolvedImage({
  client,
  enabled,
  input,
  setDiagnostics
}: UseConvolvedImageOptions): ConvolvedImageState {
  const { t } = useTranslation();
  const [result, setResult] = useState<ConvolvedImageResult | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!enabled) {
      setResult(undefined);
      setIsLoading(true);
      setError(undefined);
      return undefined;
    }

    let cancelled = false;
    const timeoutId = window.setTimeout(() => {
      setIsLoading(true);
      setError(undefined);

      withTimeout(
        client.api.computeConvolvedImage(input),
        computeTimeoutMs,
        t('status.computeTimedOut')
      )
        .then((nextResult) => {
          if (!cancelled) {
            setResult(nextResult);
            setDiagnostics(nextResult.diagnostics);
            setError(undefined);
          }
        })
        .catch((caughtError) => {
          if (!cancelled) {
            setError(caughtError instanceof Error ? caughtError.message : t('status.simulationFailed'));
          }
        })
        .finally(() => {
          if (!cancelled) {
            setIsLoading(false);
          }
        });
    }, debounceMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [client, enabled, input, setDiagnostics, t]);

  return { result, isLoading, error };
}

async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string
): Promise<T> {
  let timeoutId: number | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = window.setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    window.clearTimeout(timeoutId);
  }
}
