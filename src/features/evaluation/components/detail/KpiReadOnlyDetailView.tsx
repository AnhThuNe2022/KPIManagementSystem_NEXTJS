"use client";

import React, { useCallback, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { AppButton, useAppToast } from "@/components/ds";
import { getErrorMessage } from "@/lib/http/request";
import { useKpiEvaluationLoader } from "../../hooks/useKpiEvaluationLoader";
import { evaluationFormApi } from "../../services/evaluationFormApi";
import { exportEvaluationsApi } from "../../services/exportEvaluationsApi";
import type { FormDefinitionDto, KPIEvaluationDto } from "../../types";
import { KpiEvaluationForm } from "../form/KpiEvaluationForm";
import { KpiEvaluationShell } from "./KpiEvaluationShell";

export interface KpiReadOnlyDetailViewProps {
  id: string;
  eyebrow?: string;
  fallbackTitle?: string;
  fallbackBackHref?: string;
  loadErrorMessage?: string;
  loadKeyPrefix?: string;
  enableTimeline?: boolean;
  defaultShowTimeline?: boolean;
  dockMetaLabel?: string;
  dockAriaLabel?: string;
  renderHeaderBadges?: (evaluation: KPIEvaluationDto) => ReactNode;
  fetchEvaluation?: (evaluationId: number, signal: AbortSignal) => Promise<KPIEvaluationDto>;
  fetchDefinition?: (
    evaluationId: number,
    evalData: KPIEvaluationDto,
    signal: AbortSignal,
  ) => Promise<FormDefinitionDto[]>;
}

export function KpiReadOnlyDetailView({
  id,
  eyebrow = "Chi tiết bản đánh giá",
  fallbackTitle = "Bản đánh giá KPI",
  fallbackBackHref = "/my/evaluation",
  loadErrorMessage = "Không tải được chi tiết bản đánh giá KPI.",
  loadKeyPrefix = "readonly",
  enableTimeline = true,
  defaultShowTimeline = true,
  dockMetaLabel = "Xem đánh giá",
  dockAriaLabel = "Thanh thao tác xem đánh giá",
  renderHeaderBadges,
  fetchEvaluation,
  fetchDefinition,
}: KpiReadOnlyDetailViewProps) {
  const router = useRouter();
  const showToast = useAppToast();
  const evaluationId = Number(id);
  const validId = Number.isSafeInteger(evaluationId) && evaluationId >= 1;

  const {
    evaluation,
    definitions,
    timeline,
    timelineError,
    loading,
    error,
    reloadKey,
    reload,
  } = useKpiEvaluationLoader({
    valid: validId,
    invalidMessage: "Mã bản đánh giá không hợp lệ.",
    loadErrorMessage,
    loadKey: `${loadKeyPrefix}:${evaluationId}`,
    isMyEval: false,
    enableTimeline,
    fetchEvaluation: (signal) =>
      fetchEvaluation
        ? fetchEvaluation(evaluationId, signal)
        : evaluationFormApi.getById(evaluationId, 0, signal),
    fetchDefinition: fetchDefinition
      ? (evalData, signal) => fetchDefinition(evaluationId, evalData, signal)
      : undefined,
  });

  const [exporting, setExporting] = useState(false);

  const handleBack = useCallback(() => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push(fallbackBackHref);
  }, [fallbackBackHref, router]);

  const detailMode = useMemo<"self" | "manager">(() => {
    if (!evaluation) return "self";
    const statusLower = (evaluation.status ?? "").trim().toLowerCase();
    const hasManagerScore = (evaluation.items ?? []).some(
      (item) => item.managerActualValue != null || item.managerScore != null,
    );
    if (hasManagerScore) return "manager";
    if (!["", "drafted", "nháp", "rejected", "bị từ chối"].includes(statusLower)) {
      return "manager";
    }
    return "self";
  }, [evaluation]);

  const handleExport = async () => {
    if (!evaluation || exporting) return;
    setExporting(true);
    try {
      await exportEvaluationsApi.downloadEvaluationFile(evaluation, definitions);
      showToast("success", "Đã xuất file Excel đánh giá KPI.", "kpi-readonly-export-ok");
    } catch (cause: unknown) {
      showToast(
        "error",
        getErrorMessage(cause, "Chưa xuất được file Excel đánh giá KPI. Vui lòng thử lại."),
        "kpi-readonly-export-err",
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <KpiEvaluationShell
      loading={loading}
      error={error}
      evaluation={evaluation}
      timeline={timeline}
      timelineError={timelineError}
      canRetry={validId}
      onRetry={reload}
      backLabel="Quay lại"
      onBack={handleBack}
      showEmployeeHeader
      enableTimeline={enableTimeline}
      defaultShowTimeline={defaultShowTimeline}
      headerBadges={evaluation && renderHeaderBadges ? renderHeaderBadges(evaluation) : undefined}
      eyebrow={eyebrow}
      title={evaluation?.kpiTemplateName || fallbackTitle}
      subtitle={
        evaluation
          ? `${evaluation.userFullName || evaluation.userId || "Nhân viên"} · ${
              evaluation.periodName || evaluation.period || "Kỳ đánh giá"
            }`
          : null
      }
      rejectedLabel="Lý do từ chối"
      hasDock
      dockAriaLabel={dockAriaLabel}
      dockContent={
        <>
          <div className="ds-eval-dock-meta">
            <span className="ds-eval-dock-dot" data-tone="view" aria-hidden="true" />
            <span>{dockMetaLabel}</span>
          </div>
          <span
            className="ds-eval-dock-divider ds-eval-dock-divider-meta"
            aria-hidden="true"
          />
          <AppButton
            label="Quay lại"
            variant="secondary"
            size="sm"
            icon={<ArrowLeft className="h-4 w-4" />}
            onClick={handleBack}
          />
          <AppButton
            label={exporting ? "Đang xuất…" : "Xuất Excel"}
            variant="primary"
            size="sm"
            icon={<Download className="h-4 w-4" />}
            isLoading={exporting}
            onClick={() => void handleExport()}
          />
        </>
      }
    >
      {evaluation ? (
        <KpiEvaluationForm
          definitions={definitions}
          evaluation={evaluation}
          reloadKey={reloadKey}
          editable={false}
          mode={detailMode}
        />
      ) : null}
    </KpiEvaluationShell>
  );
}
