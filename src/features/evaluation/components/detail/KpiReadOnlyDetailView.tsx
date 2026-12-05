"use client";

import React, { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { AppButton, useAppToast } from "@/components/ds";
import { getErrorMessage } from "@/lib/http/request";
import { useKpiEvaluationLoader } from "../../hooks/useKpiEvaluationLoader";
import { evaluationFormApi } from "../../services/evaluationFormApi";
import { exportEvaluationsApi } from "../../services/exportEvaluationsApi";
import { KpiEvaluationForm } from "../form/KpiEvaluationForm";
import { KpiEvaluationShell } from "./KpiEvaluationShell";

export function KpiReadOnlyDetailView({ id }: { id: string }) {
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
    loadErrorMessage: "Không tải được chi tiết bản đánh giá KPI.",
    loadKey: `readonly:${evaluationId}`,
    isMyEval: false,
    fetchEvaluation: (signal) => evaluationFormApi.getById(evaluationId, 0, signal),
  });

  const [exporting, setExporting] = useState(false);

  const handleBack = useCallback(() => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/my-evaluation");
  }, [router]);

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
      eyebrow="Chi tiết bản đánh giá"
      title={evaluation?.kpiTemplateName || "Bản đánh giá KPI"}
      subtitle={
        evaluation
          ? `${evaluation.userFullName || evaluation.userId || "Nhân viên"} · ${
              evaluation.periodName || evaluation.period || "Kỳ đánh giá"
            }`
          : null
      }
      rejectedLabel="Lý do từ chối"
      hasDock
      dockAriaLabel="Thanh thao tác xem đánh giá"
      dockContent={
        <>
          <div className="ds-eval-dock-meta">
            <span className="ds-eval-dock-dot" data-tone="view" aria-hidden="true" />
            <span>Xem đánh giá</span>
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
