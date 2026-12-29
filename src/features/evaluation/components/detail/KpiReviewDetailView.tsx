"use client";

import React, { useCallback, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Save, XCircle } from "lucide-react";
import { AppButton, useAppToast } from "@/components/ds";
import { getErrorMessage } from "@/lib/http/request";
import { safeInternalRedirect } from "@/lib/security/redirect";
import { useKpiEvaluationLoader } from "../../hooks/useKpiEvaluationLoader";
import { evaluationFormApi } from "../../services/evaluationFormApi";
import {
  ReviewActionType,
  type GeneralReviewRequest,
  type KPIEvaluationDto,
} from "../../types";
import { extractReviewComment } from "../../utils/kpiFormParsers";
import { checkboxConflictMessage, validateKpiEvaluation } from "../../utils/kpiFormValidation";
import { KpiEvaluationForm } from "../form/KpiEvaluationForm";
import {
  KpiEvaluationActionDialog,
  type EvaluationDialogAction,
} from "./KpiEvaluationActionDialog";
import { KpiEvaluationShell } from "./KpiEvaluationShell";

const FINALIZED_REVIEW_STATUSES = new Set([
  "over",
  "completed",
  "approved",
  "hoàn tất",
  "đã đánh giá xong",
  "rejected",
  "bị từ chối",
]);

function resolveReviewBackHref(
  rawReturnUrl: string | null | undefined,
  defaultBackHref: string,
): string {
  const safe = safeInternalRedirect(rawReturnUrl, defaultBackHref);
  if (safe === defaultBackHref || safe.startsWith(`${defaultBackHref}?`)) {
    return safe;
  }
  return defaultBackHref;
}

export function KpiReviewDetailView({
  id,
  stepId,
  reviewer,
}: {
  id: string;
  stepId: string;
  reviewer: "manager" | "hr";
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const showToast = useAppToast();

  const evaluationId = Number(id);
  const currentStepId = Number(stepId);
  const validParams =
    Number.isSafeInteger(evaluationId) &&
    evaluationId >= 1 &&
    Number.isSafeInteger(currentStepId) &&
    currentStepId >= 1;

  const defaultBackHref = reviewer === "manager" ? "/manager/pending" : "/hr/pending";
  const backHref = resolveReviewBackHref(searchParams.get("returnUrl"), defaultBackHref);
  const backLabel =
    reviewer === "manager" ? "Danh sách chờ đánh giá" : "Danh sách HR chờ duyệt";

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
    valid: validParams,
    invalidMessage: "Mã bản đánh giá hoặc bước duyệt không hợp lệ.",
    loadErrorMessage: "Không tải được hồ sơ đánh giá KPI.",
    loadKey: `review:${evaluationId}:${currentStepId}`,
    definitionStepId: currentStepId,
    isMyEval: false,
    fetchEvaluation: (signal) =>
      evaluationFormApi.getById(evaluationId, currentStepId, signal),
  });

  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [savingDraft, setSavingDraft] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [dialogAction, setDialogAction] = useState<EvaluationDialogAction>(null);

  const statusLower = (evaluation?.status ?? "").trim().toLowerCase();
  const canEdit = Boolean(evaluation) && !FINALIZED_REVIEW_STATUSES.has(statusLower);

  const buildReviewPayload = useCallback(
    (evalData: KPIEvaluationDto, actionType: "approve" | "draft"): GeneralReviewRequest => {
      const formComment = extractReviewComment(evalData.extraData);
      return {
        Action: ReviewActionType.Approved,
        ...(formComment ? { Comment: formComment } : {}),
        ExtraData: evalData.extraData,
        StepId: currentStepId,
        Items: (evalData.items ?? []).map((item) => ({
          Id: item.id,
          KPIIndicatorId: item.kpiIndicatorId,
          Score: item.score ?? 0,
          ManagerActualValue: item.managerActualValue ?? null,
          ManagerScore: item.managerScore ?? null,
          ManagerNote: item.managerNote ?? "",
          ...(reviewer === "manager" ? { UserOrganizationId: item.userOrganizationId ?? null } : {}),
        })),
        ...(actionType === "draft" ? { isSaveDraft: true } : {}),
      };
    },
    [currentStepId, reviewer],
  );

  const handleSaveDraft = async () => {
    if (!evaluation || !canEdit || savingDraft || actionBusy) return;
    const conflict = checkboxConflictMessage(definitions, evaluation);
    if (conflict) return showToast("warning", conflict);
    setSavingDraft(true);
    try {
      await evaluationFormApi.reviewAction(
        evaluation.id,
        buildReviewPayload(evaluation, "draft"),
      );
      showToast("success", "Đã lưu nháp đánh giá thành công.", "kpi-review-draft-ok");
    } catch (cause: unknown) {
      showToast(
        "error",
        getErrorMessage(cause, "Chưa lưu được bản nháp đánh giá."),
        "kpi-review-draft-err",
      );
    } finally {
      setSavingDraft(false);
    }
  };

  const handleRequestApprove = () => {
    if (!evaluation || !canEdit || savingDraft || actionBusy) return;
    const conflict = checkboxConflictMessage(definitions, evaluation);
    if (conflict) return showToast("warning", conflict);
    const invalid = validateKpiEvaluation(definitions, evaluation, "manager");
    setValidationErrors(invalid);
    if (invalid.length > 0) {
      const missingItems = invalid.filter((k) => k.startsWith("manager-item:")).length;
      const missingFields = invalid.length - missingItems;
      const parts: string[] = [];
      if (missingFields > 0) parts.push(`${missingFields} trường bắt buộc`);
      if (missingItems > 0) parts.push(`${missingItems} tiêu chí điểm quản lý`);
      showToast(
        "warning",
        `Vui lòng hoàn thiện đầy đủ ${parts.join(" và ")} trước khi phê duyệt.`,
        "kpi-review-validate-warn",
      );
      return;
    }
    setDialogAction("approve");
  };

  const handleConfirmAction = async (rejectComment?: string) => {
    if (!evaluation || !canEdit || !dialogAction || actionBusy) return;

    if (dialogAction === "approve") {
      const invalid = validateKpiEvaluation(definitions, evaluation, "manager");
      setValidationErrors(invalid);
      if (invalid.length > 0) {
        setDialogAction(null);
        return;
      }
    }

    setActionBusy(true);
    try {
      if (dialogAction === "reject") {
        const trimmed = (rejectComment ?? "").trim();
        if (!trimmed) return;
        await evaluationFormApi.reviewAction(evaluation.id, {
          Action: ReviewActionType.Rejected,
          Comment: trimmed,
          StepId: currentStepId,
        });
        showToast("success", "Đã trả về bản đánh giá cho nhân viên.", "kpi-review-reject-ok");
        setDialogAction(null);
        router.replace(backHref);
        return;
      }

      if (dialogAction === "approve") {
        await evaluationFormApi.reviewAction(
          evaluation.id,
          buildReviewPayload(evaluation, "approve"),
        );
        showToast("success", "Đã phê duyệt bản đánh giá KPI thành công.", "kpi-review-approve-ok");
        setDialogAction(null);
        router.replace(backHref);
      }
    } catch (cause: unknown) {
      showToast(
        "error",
        getErrorMessage(
          cause,
          dialogAction === "reject"
            ? "Chưa trả về được bản đánh giá."
            : "Chưa phê duyệt được bản đánh giá.",
        ),
        "kpi-review-action-err",
      );
    } finally {
      setActionBusy(false);
    }
  };

  const subtitle =
    reviewer === "manager"
      ? [
          evaluation?.jobPositionName,
          evaluation?.departmentName,
          evaluation?.periodName || evaluation?.period,
          evaluation?.kpiTemplateName,
        ]
          .filter(Boolean)
          .join(" · ")
      : [
          evaluation?.userFullName || evaluation?.userId || "Nhân viên",
          evaluation?.periodName || evaluation?.period || "Kỳ đánh giá",
        ]
          .filter(Boolean)
          .join(" · ");

  return (
    <KpiEvaluationShell
      loading={loading}
      error={error || (!evaluation && !loading ? "Không tìm thấy dữ liệu bản đánh giá hoặc bản ghi đã được xử lý." : "")}
      evaluation={evaluation}
      timeline={timeline}
      timelineError={timelineError}
      canRetry={validParams}
      onRetry={reload}
      backLabel={backLabel}
      backHref={backHref}
      errorBackLabel="Quay lại danh sách"
      errorBackHref={backHref}
      showEmployeeHeader
      eyebrow={reviewer === "manager" ? "Đánh giá nhân sự" : "HR đánh giá"}
      title={
        reviewer === "manager"
          ? evaluation?.userFullName || "Bản đánh giá KPI"
          : evaluation?.kpiTemplateName || "Bản đánh giá KPI"
      }
      subtitle={subtitle}
      rejectedLabel="Lý do trả về"
      hasDock
      dockAriaLabel="Thanh thao tác phê duyệt"
      dockContent={
        <>
          <div className="ds-eval-dock-meta">
            <span
              className="ds-eval-dock-dot"
              data-tone={canEdit ? "review" : "view"}
              aria-hidden="true"
            />
            <span>{reviewer === "manager" ? "Quản lý duyệt" : "HR duyệt"}</span>
          </div>
          <span
            className="ds-eval-dock-divider ds-eval-dock-divider-meta"
            aria-hidden="true"
          />
          <AppButton
            label="Quay lại"
            variant={canEdit ? "ghost" : "secondary"}
            size="sm"
            icon={<ArrowLeft className="h-4 w-4" />}
            href={backHref}
            isDisabled={savingDraft || actionBusy}
          />
          {canEdit ? (
            <>
              <span className="ds-eval-dock-divider" aria-hidden="true" />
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
                label="Trả về"
                variant="destructive"
                size="sm"
                icon={<XCircle className="h-4 w-4" />}
                isDisabled={savingDraft || actionBusy}
                onClick={() => setDialogAction("reject")}
              />
              <AppButton
                label="Duyệt"
                variant="primary"
                size="sm"
                icon={<CheckCircle2 className="h-4 w-4" />}
                isDisabled={savingDraft || actionBusy}
                onClick={handleRequestApprove}
              />
            </>
          ) : null}
        </>
      }
    >
      {evaluation ? (
        <KpiEvaluationForm
          definitions={definitions}
          evaluation={evaluation}
          reloadKey={reloadKey}
          editable={canEdit}
          mode="manager"
          validationErrors={validationErrors}
          onEvaluationChange={(next) => {
            setEvaluation(next);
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
