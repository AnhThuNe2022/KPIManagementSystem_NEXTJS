"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";

export interface UseAsyncResourceOptions<T> {
  key: string | number | boolean;
  fetcher: (signal: AbortSignal) => Promise<T>;
  initialData: NoInfer<T>;
  enabled?: boolean;
  fallbackError?: string;
  onSuccess?: (data: NoInfer<T>) => void;
  onError?: (err: unknown, message: string) => void;
}

export interface UseAsyncResourceResult<T> {
  data: T;
  setData: React.Dispatch<React.SetStateAction<T>>;
  isLoading: boolean;
  error: string | null;
  isUnauthorized: boolean;
  reload: () => void;
  clearError: () => void;
}

/** Shared client fetch hook with AbortController cancellation, 401 flag, and reload(). */
export function useAsyncResource<T>(options: UseAsyncResourceOptions<T>): UseAsyncResourceResult<T> {
  const { key, enabled = true } = options;

  const [data, setData] = useState<T>(options.initialData);
  const [isLoading, setIsLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const optRef = useRef(options);
  optRef.current = options;
  const ctrlRef = useRef<AbortController | null>(null);

  const reload = useCallback(() => setReloadTick((t) => t + 1), []);
  const clearError = useCallback(() => {
    setError(null);
    setIsUnauthorized(false);
  }, []);

  useEffect(() => {
    ctrlRef.current?.abort();
    if (!enabled) {
      ctrlRef.current = null;
      setIsLoading(false);
      return;
    }

    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    setIsLoading(true);
    setError(null);
    setIsUnauthorized(false);

    void optRef.current
      .fetcher(ctrl.signal)
      .then((result) => {
        if (ctrl.signal.aborted) return;
        setData(result);
        optRef.current.onSuccess?.(result);
      })
      .catch((err: unknown) => {
        if (isAbortError(err) || ctrl.signal.aborted) return;
        const msg = getErrorMessage(err, optRef.current.fallbackError ?? "Không thể tải dữ liệu.");
        setError(msg);
        setIsUnauthorized(err instanceof ApiRequestError && err.status === 401);
        optRef.current.onError?.(err, msg);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setIsLoading(false);
      });

    return () => ctrl.abort();
  }, [key, enabled, reloadTick]);

  return { data, setData, isLoading, error, isUnauthorized, reload, clearError };
}
