"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Send, Trash2 } from "lucide-react";
import { AppButton, useAppToast } from "@/components/ds";
import { getErrorMessage } from "@/lib/http/request";
import { useKpiEvaluationLoader } from "../../hooks/useKpiEvaluationLoader";
import { evaluationFormApi } from "../../services/evaluationFormApi";
import {
  ReviewActionType,
  type GeneralReviewRequest,
  type KPIEvaluationDto,
} from "../../types";
import { validateKpiEvaluation } from "../../utils/kpiFormValidation";
import { KpiEvaluationForm } from "../form/KpiEvaluationForm";
import {
  KpiEvaluationActionDialog,
  type EvaluationDialogAction,
} from "./KpiEvaluationActionDialog";
import { KpiEvaluationShell } from "./KpiEvaluationShell";

export interface KpiSelfEvaluationViewProps {
  periodTemplateId: string;
  embedded?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  onEvaluationLoaded?: (evaluation: KPIEvaluationDto | null) => void;
  onDeleted?: () => void;
  onRequestChangePeriod?: () => void;
}

export function KpiSelfEvaluationView({
  periodTemplateId,
  embedded = false,
  onDirtyChange,
  onEvaluationLoaded,
  onDeleted,
  onRequestChangePeriod,
}: KpiSelfEvaluationViewProps) {
  const router = useRouter();
  const showToast = useAppToast();

  const parsedId = Number(periodTemplateId);
  const validId = Number.isSafeInteger(parsedId) && parsedId >= 1;

  const {
    evaluation,
    setEvaluation,
    definitions,
    timeline,
    timelineError,
    loading,
    error,
    reloadKey,
    reload,
  } = useKpiEvaluationLoader({
    valid: validId,
    invalidMessage: "Mã kỳ biểu mẫu đánh giá không hợp lệ.",
    loadErrorMessage: "Không tải được phiếu đánh giá KPI.",
    loadKey: `self:${parsedId}`,
    isMyEval: true,
    fetchEvaluation: (signal) => evaluationFormApi.getMy(parsedId, signal),
  });

  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [savingDraft, setSavingDraft] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [dialogAction, setDialogAction] = useState<EvaluationDialogAction>(null);

  useEffect(() => {
    onDirtyChange?.(false);
    setValidationErrors([]);
  }, [onDirtyChange, periodTemplateId, reloadKey]);

  useEffect(() => {
    onEvaluationLoaded?.(evaluation);
  }, [evaluation, onEvaluationLoaded]);

  const canEdit = ["drafted", "rejected"].includes(evaluation?.status?.trim().toLowerCase() ?? "");

  const buildSelfPayload = useCallback(
    (evalData: KPIEvaluationDto, isSaveDraft: boolean): GeneralReviewRequest => ({
      Action: ReviewActionType.Submitted,
      ExtraData: evalData.extraData,
      Items: (evalData.items ?? []).map((item) => ({
        Id: item.id,
        KPIIndicatorId: item.kpiIndicatorId,
        Score: item.score ?? 0,
        ActualValue: item.actualValue ?? null,
        UserOrganizationId: item.userOrganizationId ?? null,
      })),
      ...(isSaveDraft ? { isSaveDraft: true } : {}),
    }),
    [],
  );

  const handleSaveDraft = async () => {
    if (!evaluation || !canEdit || savingDraft || actionBusy) return;
    setSavingDraft(true);
    try {
      await evaluationFormApi.reviewAction(evaluation.id, buildSelfPayload(evaluation, true));
      onDirtyChange?.(false);
      showToast("success", "Đã lưu bản nháp đánh giá KPI.", "kpi-eval-draft-ok");
    } catch (cause: unknown) {
      showToast(
        "error",
        getErrorMessage(cause, "Chưa lưu được bản nháp. Vui lòng thử lại."),
        "kpi-eval-draft-err",
      );
    } finally {
      setSavingDraft(false);
    }
  };

  const handleRequestSubmit = () => {
    if (!evaluation || !canEdit || savingDraft || actionBusy) return;
    const invalid = validateKpiEvaluation(definitions, evaluation, "self");
    setValidationErrors(invalid);
    if (invalid.length > 0) {
      const missingItems = invalid.filter((k) => k.startsWith("item:")).length;
      const missingFields = invalid.length - missingItems;
      const parts: string[] = [];
      if (missingFields > 0) parts.push(`${missingFields} trường bắt buộc`);
      if (missingItems > 0) parts.push(`${missingItems} tiêu chí KPI`);
      showToast(
        "warning",
        `Vui lòng hoàn thiện đầy đủ ${parts.join(" và ")} trước khi gửi duyệt.`,
        "kpi-eval-validate-warn",
      );
      return;
    }
    setDialogAction("submit");
  };

  const handleConfirmAction = async () => {
    if (!evaluation || !dialogAction || actionBusy) return;
    if (dialogAction === "submit") {
      const invalid = validateKpiEvaluation(definitions, evaluation, "self");
      setValidationErrors(invalid);
      if (invalid.length > 0) {
        setDialogAction(null);
        return;
      }
    }

    setActionBusy(true);
    try {
      if (dialogAction === "delete") {
        await evaluationFormApi.delete(evaluation.id);
        onDirtyChange?.(false);
        showToast("success", "Đã xóa bản đánh giá KPI.", "kpi-eval-del-ok");
        setDialogAction(null);
        if (onDeleted) {
          onDeleted();
        } else {
          router.replace("/kpievaluation");
        }
        return;
      }

      if (dialogAction === "submit") {
        await evaluationFormApi.reviewAction(evaluation.id, buildSelfPayload(evaluation, false));
        onDirtyChange?.(false);
        showToast("success", "Đã gửi duyệt bản đánh giá KPI thành công.", "kpi-eval-submit-ok");
        setDialogAction(null);
        reload();
      }
    } catch (cause: unknown) {
      showToast(
        "error",
        getErrorMessage(
          cause,
          dialogAction === "delete"
            ? "Chưa xóa được bản đánh giá KPI."
            : "Chưa gửi duyệt được bản đánh giá KPI.",
        ),
        "kpi-eval-action-err",
      );
    } finally {
      setActionBusy(false);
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
      backLabel="Đánh giá của tôi"
      backHref="/my-evaluation"
      errorBackLabel="Chọn lại kỳ đánh giá"
      errorBackHref={onRequestChangePeriod ? undefined : "/kpievaluation"}
      onErrorBack={onRequestChangePeriod}
      embedded={embedded}
      eyebrow="Đánh giá KPI"
      title={evaluation?.kpiTemplateName || "Bản đánh giá KPI"}
      subtitle={evaluation?.periodName || evaluation?.period || "Kỳ đánh giá"}
      rejectedLabel="Lý do từ chối"
      hasDock={canEdit}
      dockAriaLabel="Thanh thao tác bản đánh giá"
      dockContent={
        canEdit ? (
          <>
            <div className="ds-eval-dock-meta">
              <span className="ds-eval-dock-dot" data-tone="edit" aria-hidden="true" />
              <span>Tự đánh giá</span>
            </div>
            <span
              className="ds-eval-dock-divider ds-eval-dock-divider-meta"
              aria-hidden="true"
            />
            <AppButton
              label={savingDraft ? "Đang lưu…" : "Lưu nháp"}
              variant="secondary"
              size="sm"
              icon={<Save className="h-4 w-4" />}
              isLoading={savingDraft}
              isDisabled={actionBusy}
              onClick={() => void handleSaveDraft()}
            />
            <AppButton
              label="Xóa"
              variant="destructive"
              size="sm"
              icon={<Trash2 className="h-4 w-4" />}
              isDisabled={savingDraft || actionBusy}
              onClick={() => setDialogAction("delete")}
            />
            <AppButton
              label="Gửi duyệt"
              variant="primary"
              size="sm"
              icon={<Send className="h-4 w-4" />}
              isDisabled={savingDraft || actionBusy}
              onClick={handleRequestSubmit}
            />
          </>
        ) : undefined
      }
    >
      {evaluation ? (
        <KpiEvaluationForm
          definitions={definitions}
          evaluation={evaluation}
          reloadKey={reloadKey}
          editable={canEdit}
          mode="self"
          validationErrors={validationErrors}
          onEvaluationChange={(next) => {
            setEvaluation(next);
            onDirtyChange?.(true);
            if (validationErrors.length > 0) setValidationErrors([]);
          }}
        />
      ) : null}

      <KpiEvaluationActionDialog
        action={dialogAction}
        busy={actionBusy}
        onClose={() => setDialogAction(null)}
        onConfirm={handleConfirmAction}
      />
    </KpiEvaluationShell>
  );
}
