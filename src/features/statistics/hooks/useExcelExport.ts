"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isAbortError } from "@/lib/http/request";

export type ExcelExportState = "idle" | "loading" | "complete";

export interface ExcelExportHandlers<T> {
  shouldMarkComplete?: (result: T) => boolean;
  onSuccess?: (result: T) => void;
  onError?: (error: unknown) => void;
}

export function useExcelExport(resetDelayMs = 1400) {
  const [state, setState] = useState<ExcelExportState>("idle");
  const controllerRef = useRef<AbortController | null>(null);

  const reset = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setState("idle");
  }, []);

  useEffect(() => {
    if (state !== "complete") return;
    const timer = window.setTimeout(() => setState("idle"), resetDelayMs);
    return () => window.clearTimeout(timer);
  }, [resetDelayMs, state]);

  useEffect(
    () => () => {
      controllerRef.current?.abort();
      controllerRef.current = null;
    },
    [],
  );

  const run = useCallback(
    async <T,>(
      task: (signal: AbortSignal) => Promise<T>,
      handlers?: ExcelExportHandlers<T>,
    ): Promise<void> => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      setState("loading");

      try {
        const result = await task(controller.signal);
        if (controller.signal.aborted || controllerRef.current !== controller) return;
        const completed = handlers?.shouldMarkComplete
          ? handlers.shouldMarkComplete(result)
          : true;
        setState(completed ? "complete" : "idle");
        handlers?.onSuccess?.(result);
      } catch (cause: unknown) {
        if (controllerRef.current !== controller) return;
        setState("idle");
        if (!controller.signal.aborted && !isAbortError(cause)) {
          handlers?.onError?.(cause);
        }
      } finally {
        if (controllerRef.current === controller) {
          controllerRef.current = null;
        }
      }
    },
    [],
  );

  return { state, run, reset };
}
