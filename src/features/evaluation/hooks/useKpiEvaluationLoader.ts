"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getErrorMessage, isAbortError } from "@/lib/http/request";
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
  fetchEvaluation: (signal: AbortSignal) => Promise<KPIEvaluationDto>;
}

export function useKpiEvaluationLoader({
  valid,
  invalidMessage,
  loadErrorMessage,
  loadKey,
  definitionStepId,
  isMyEval,
  fetchEvaluation,
}: UseKpiEvaluationLoaderOptions) {
  const [evaluation, setEvaluation] = useState<KPIEvaluationDto | null>(null);
  const [definitions, setDefinitions] = useState<FormDefinitionDto[]>([]);
  const [timeline, setTimeline] = useState<EvaluationTimelineSummaryDto | null>(null);
  const [timelineError, setTimelineError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const fetchRef = useRef(fetchEvaluation);
  useEffect(() => {
    fetchRef.current = fetchEvaluation;
  }, [fetchEvaluation]);

  const reload = useCallback(() => {
    setReloadKey((v) => v + 1);
  }, []);

  useEffect(() => {
    // Always clear previous evaluation state on route/parameter transitions
    setEvaluation(null);
    setDefinitions([]);
    setTimeline(null);
    setTimelineError(null);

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

        const [defResult, timelineResult] = await Promise.allSettled([
          evaluationFormApi.getDefinition(
            evalData.id,
            controller.signal,
            definitionStepId,
            isMyEval,
          ),
          evaluationFormApi.getTimeline(evalData.id, controller.signal),
        ]);
        if (controller.signal.aborted) return;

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
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted && !isAbortError(cause)) {
          setError(getErrorMessage(cause, loadErrorMessage));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [definitionStepId, invalidMessage, isMyEval, loadErrorMessage, loadKey, reloadKey, valid]);

  return {
    evaluation,
    setEvaluation,
    definitions,
    timeline,
    timelineError,
    loading,
    error,
    reloadKey,
    reload,
  };
}
