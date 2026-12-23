"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";
import { evaluationFormApi } from "../services/evaluationFormApi";
import type {
  EvaluationTimelineSummaryDto,
  FormDefinitionDto,
  KPIEvaluationDto,
} from "../types";

export interface UseKpiEvaluationLoaderOptions {
  valid: boolean;
  invalidMessage: string;
  loadErrorMessage: string;
  loadKey: string;
  definitionStepId?: number;
  isMyEval: boolean;
  enableTimeline?: boolean;
  fetchEvaluation: (signal: AbortSignal) => Promise<KPIEvaluationDto>;
  fetchDefinition?: (evalData: KPIEvaluationDto, signal: AbortSignal) => Promise<FormDefinitionDto[]>;
}

export function useKpiEvaluationLoader({
  valid,
  invalidMessage,
  loadErrorMessage,
  loadKey,
  definitionStepId,
  isMyEval,
  enableTimeline = true,
  fetchEvaluation,
  fetchDefinition,
}: UseKpiEvaluationLoaderOptions) {
  const [evaluation, setEvaluation] = useState<KPIEvaluationDto | null>(null);
  const [definitions, setDefinitions] = useState<FormDefinitionDto[]>([]);
  const [timeline, setTimeline] = useState<EvaluationTimelineSummaryDto | null>(null);
  const [timelineError, setTimelineError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const fetchRef = useRef(fetchEvaluation);
  const fetchDefRef = useRef(fetchDefinition);
  const hydrateCtrlRef = useRef<AbortController | null>(null);
  useEffect(() => {
    fetchRef.current = fetchEvaluation;
  }, [fetchEvaluation]);
  useEffect(() => {
    fetchDefRef.current = fetchDefinition;
  }, [fetchDefinition]);

  const reload = useCallback(() => {
    setReloadKey((v) => v + 1);
  }, []);

  const loadAuxData = useCallback(
    async (evalData: KPIEvaluationDto, signal: AbortSignal) => {
      const defPromise = fetchDefRef.current
        ? fetchDefRef.current(evalData, signal)
        : evaluationFormApi.getDefinition(evalData.id, signal, definitionStepId, isMyEval);

      if (!enableTimeline) {
        try {
          const defs = await defPromise;
          if (!signal.aborted) {
            setDefinitions(defs);
            setTimeline(null);
            setTimelineError(null);
          }
        } catch (reason: unknown) {
          if (!signal.aborted && !isAbortError(reason)) {
            setError(getErrorMessage(reason, "Không tải được cấu hình biểu mẫu KPI."));
          }
        }
        return;
      }

      const [defResult, timelineResult] = await Promise.allSettled([
        defPromise,
        evaluationFormApi.getTimeline(evalData.id, signal),
      ]);
      if (signal.aborted) return;

      if (defResult.status === "fulfilled") {
        setDefinitions(defResult.value);
      } else if (!isAbortError(defResult.reason)) {
        setError(getErrorMessage(defResult.reason, "Không tải được cấu hình biểu mẫu KPI."));
      }

      if (timelineResult.status === "fulfilled") {
        setTimeline(timelineResult.value);
      } else if (!isAbortError(timelineResult.reason)) {
        setTimelineError(
          getErrorMessage(timelineResult.reason, "Không tải được tiến trình phê duyệt."),
        );
      }
    },
    [definitionStepId, enableTimeline, isMyEval],
  );

  const hydrateEvaluation = useCallback(
    (evalData: KPIEvaluationDto) => {
      hydrateCtrlRef.current?.abort();
      const ctrl = new AbortController();
      hydrateCtrlRef.current = ctrl;

      setEvaluation(evalData);
      setDefinitions([]);
      setTimeline(null);
      setTimelineError(null);
      setError("");
      setErrorCode(null);
      setLoading(true);

      void loadAuxData(evalData, ctrl.signal).finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    },
    [loadAuxData],
  );

  useEffect(() => {
    hydrateCtrlRef.current?.abort();
    // Always clear previous evaluation state on route/parameter transitions
    setEvaluation(null);
    setDefinitions([]);
    setTimeline(null);
    setTimelineError(null);
    setErrorCode(null);

    if (!valid) {
      setError(invalidMessage);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError("");

    fetchRef
      .current(controller.signal)
      .then(async (evalData) => {
        if (controller.signal.aborted) return;
        setEvaluation(evalData);
        await loadAuxData(evalData, controller.signal);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted && !isAbortError(cause)) {
          setErrorCode(cause instanceof ApiRequestError ? cause.code : null);
          setError(getErrorMessage(cause, loadErrorMessage));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => {
      controller.abort();
      hydrateCtrlRef.current?.abort();
    };
  }, [invalidMessage, loadAuxData, loadErrorMessage, loadKey, reloadKey, valid]);

  return {
    evaluation,
    setEvaluation,
    hydrateEvaluation,
    definitions,
    timeline,
    timelineError,
    loading,
    error,
    errorCode,
    reloadKey,
    reload,
  };
}
