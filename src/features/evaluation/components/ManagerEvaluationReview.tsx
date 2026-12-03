"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ReloadIcon } from "@radix-ui/react-icons";
import { notify } from "@/components/ui/Toaster";
import { requestMessage } from "../evaluationDisplay";
import { evaluationTimelineApi } from "../services/evaluationTimelineApi";
import { kpiEvaluationFormApi } from "../services/kpiEvaluationFormApi";
import { ActionHistoty, type FormDefinitionDto, type GeneralReviewRequest, type ItemManagerInput, type KPIEvaluationDto } from "../types/kpiEvaluation";
import type { EvaluationTimelineSummaryDto } from "../types/evaluationTimeline";
import { EvaluationActionDialog, type EvaluationAction } from "./EvaluationActionDialog";
import { EvaluationTimeline } from "./EvaluationTimeline";
import { KPIEvaluationForm, validateKpiEvaluation } from "./KPIEvaluationForm";
import { KPIEmployeeHeader } from "./KPIEmployeeHeader";
import { handleRequestError } from "@/lib/api/errors";

type Props = { id: string; stepId: string };

function managerItems(evaluation: KPIEvaluationDto): ItemManagerInput[] {
  return evaluation.items.map((item) => ({
    Id: item.id,
    KPIIndicatorId: item.kpiIndicatorId,
    Score: item.score ?? 0,
    ManagerActualValue: item.managerActualValue,
    ManagerScore: item.managerScore,
    ManagerNote: item.managerNote ?? "",
    UserOrganizationId: item.userOrganizationId,
  }));
}

export function ManagerEvaluationReview({ id, stepId }: Props) {
  const router = useRouter();
  const [evaluation, setEvaluation] = useState<KPIEvaluationDto | null>(null);
  const [definitions, setDefinitions] = useState<FormDefinitionDto[]>([]);
  const [timeline, setTimeline] = useState<EvaluationTimelineSummaryDto>({ totalSteps: 0, completedSteps: 0, evaluationTimelineDTOs: [] });
  const [timelineError, setTimelineError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [pendingAction, setPendingAction] = useState<EvaluationAction | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  useEffect(() => {
    const evaluationId = Number(id);
    const currentStepId = Number(stepId);
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setTimelineError("");
    setEvaluation(null);
    setDefinitions([]);
    setValidationErrors([]);

    if (!Number.isSafeInteger(evaluationId) || evaluationId < 1 || !Number.isSafeInteger(currentStepId) || currentStepId < 1) {
      setError("Mã bản đánh giá hoặc bước duyệt không hợp lệ.");
      setLoading(false);
      return () => controller.abort();
    }

    void kpiEvaluationFormApi.getById(evaluationId, currentStepId, controller.signal)
      .then(async (response) => {
        if (controller.signal.aborted) return;
        if (!response.success || !response.data?.id) throw new Error(response.message || "Không tải được bản đánh giá.");
        const normalized: KPIEvaluationDto = {
          ...response.data,
          items: response.data.items ?? [],
          extraData: response.data.extraData ?? {},
        };
        setEvaluation(normalized);
        const [formResult, timelineResult] = await Promise.allSettled([
          kpiEvaluationFormApi.getDefinition(evaluationId, controller.signal, currentStepId, false),
          evaluationTimelineApi.getByEvaluationId(evaluationId, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        if (formResult.status === "rejected") throw formResult.reason;
        setDefinitions(Array.isArray(formResult.value) ? formResult.value : []);
        if (timelineResult.status === "fulfilled" && timelineResult.value.success && timelineResult.value.data) {
          setTimeline({
            totalSteps: timelineResult.value.data.totalSteps ?? 0,
            completedSteps: timelineResult.value.data.completedSteps ?? 0,
            evaluationTimelineDTOs: timelineResult.value.data.evaluationTimelineDTOs ?? [],
          });
        } else {
          setTimelineError(timelineResult.status === "rejected"
            ? requestMessage(timelineResult.reason, "Không tải được tiến trình phê duyệt.")
            : timelineResult.value.message || "Không tải được tiến trình phê duyệt.");
        }
      })
      .catch((cause: unknown) => {
        const message = handleRequestError(cause, "Không tải được bản đánh giá.", controller.signal);
        if (message) {
            setError(message);
          }
        //if (!controller.signal.aborted) setError(requestMessage(cause, "Không tải được bản đánh giá."));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [id, stepId]);

  async function sendReview(request: GeneralReviewRequest, successMessage: string, failureMessage: string, returnToList: boolean) {
    if (!evaluation || saving) return false;
    setSaving(true);
    try {
      const response = await kpiEvaluationFormApi.reviewAction(evaluation.id, request);
      if (!response.success) {
        notify("error", response.message || failureMessage);
        return false;
      }
      notify("success", successMessage);
      if (returnToList) router.replace("/manager/pending");
      return true;
    } catch (cause) {
      notify("error", requestMessage(cause, failureMessage));
      return false;
    } finally {
      setSaving(false);
    }
  }

  function requestApprove() {
    if (!evaluation || saving) return;
    const errors = validateKpiEvaluation(definitions, evaluation, "manager");
    setValidationErrors(errors);
    if (errors.length) {
      const missingItems = errors.filter((key) => key.startsWith("manager-item:")).length;
      const requiredFields = errors.length - missingItems;
      notify("warning", [
        requiredFields ? `Còn ${requiredFields} trường bắt buộc chưa nhập.` : "",
        missingItems ? `Còn ${missingItems} chỉ tiêu chưa nhập Giá trị thực tế.` : "",
      ].filter(Boolean).join(" "));
      return;
    }
    setPendingAction("approve");
  }

  async function saveDraft() {
    if (!evaluation) return;
    await sendReview({
      Action: ActionHistoty.Approved,
      Comment: evaluation.extraData.managersenior_comments == null ? "" : String(evaluation.extraData.managersenior_comments),
      ExtraData: evaluation.extraData,
      StepId: Number(stepId),
      Items: managerItems(evaluation),
      isSaveDraft: true,
    }, "Đã lưu nháp thành công.", "Lưu nháp thất bại.", false);
  }

  async function confirmAction() {
    if (!evaluation || !pendingAction || saving) return;
    const action = pendingAction;
    const request: GeneralReviewRequest = action === "reject"
      ? {
          Action: ActionHistoty.Rejected,
          Comment: rejectReason.trim(),
          StepId: Number(stepId),
        }
      : {
          Action: ActionHistoty.Approved,
          ExtraData: evaluation.extraData,
          StepId: Number(stepId),
          Items: managerItems(evaluation),
        };
    const succeeded = await sendReview(
      request,
      action === "approve" ? "Đã duyệt thành công." : "Đã trả về thành công.",
      action === "approve" ? "Duyệt thất bại." : "Trả về thất bại.",
      true,
    );
    if (succeeded) {
      setPendingAction(null);
      setRejectReason("");
    }
  }

  if (loading) return <div className="mx-auto max-w-5xl space-y-5" role="status" aria-busy="true">
    <div className="h-32 animate-pulse rounded-2xl bg-[rgb(var(--color-border)/.35)]" />
    <div className="h-72 animate-pulse rounded-2xl bg-[rgb(var(--color-border)/.35)]" />
  </div>;

  if (error || !evaluation) {
  return (
    <section
      role="alert"
      aria-live="polite"
      className="mx-auto my-8 max-w-2xl rounded-2xl border border-[rgb(var(--color-border))] bg-[rgb(var(--color-surface))] p-6 sm:p-8 shadow-[var(--shadow-card)]"
    >
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-start">
        {/* Icon cảnh báo */}
        <div
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-500/20 bg-red-500/10 text-red-600 dark:text-red-400"
        >
          <svg
            className="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </div>

        {/* Nội dung & hành động */}
        <div className="min-w-0 flex-1">
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[rgb(var(--color-text))]">
            Không thể tải bản đánh giá
          </h1>

          <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-[rgb(var(--color-muted))]">
            {error || "Không tìm thấy dữ liệu bản đánh giá hoặc bản ghi đã được xử lý."}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/manager/pending"
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[rgb(var(--color-border))] bg-transparent px-4 py-2 text-sm font-semibold text-[rgb(var(--color-text))] transition-colors hover:bg-black/5 dark:hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--color-text))]"
            >
              <span aria-hidden="true">←</span>
              <span>Quay lại danh sách</span>
            </Link>

            {/* Tuỳ chọn: thêm nút thử lại nếu có hàm retry */}
            {/* <button
              type="button"
              onClick={handleRetry}
              className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[rgb(var(--color-text))] px-4 py-2 text-sm font-semibold text-[rgb(var(--color-surface))] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              Thử tải lại
            </button> */}
          </div>
        </div>
      </div>
    </section>
  );
}

  return <div className="mx-auto max-w-[1400px] space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Link href="/manager/pending" className="text-sm font-semibold text-[rgb(var(--color-brand))] hover:underline">← Danh sách chờ đánh giá</Link>
      <span className="rounded-full border border-[rgb(var(--color-brand)/.3)] bg-[rgb(var(--color-brand)/.1)] px-3 py-1.5 text-xs font-semibold text-[rgb(var(--color-brand))]">{evaluation.status}</span>
    </div>
    <KPIEmployeeHeader
      employeeCode={evaluation.systemcodeEmployee}
      employeeName={evaluation.userFullName || evaluation.userId}
      positionName={evaluation.jobPositionName}
      managerName={evaluation.managerDirect}
      managerCode={evaluation.systemcodeDirectManager}
      managerPosition={evaluation.jobDirectManager}
    />
    <section className="rounded-2xl border border-[rgb(var(--color-border))] bg-[rgb(var(--color-surface))] p-5 shadow-[var(--shadow-card)] sm:p-7">
      <span className="text-sm font-semibold text-[rgb(var(--color-brand))]">Đánh giá nhân sự</span>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-[rgb(var(--color-text))]">{evaluation.userFullName || "Bản đánh giá KPI"}</h1>
      <p className="mt-2 text-sm text-[rgb(var(--color-muted))]">
        {[evaluation.jobPositionName, evaluation.departmentName, evaluation.periodName || evaluation.period, evaluation.kpiTemplateName]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {evaluation.rejectedReason && <p className="mt-4 rounded-xl border border-[rgb(var(--color-accent)/.25)] bg-[rgb(var(--color-accent)/.08)] p-3 text-sm text-[rgb(var(--color-text))]"><strong>Lý do trả về:</strong> {evaluation.rejectedReason}</p>}
    </section>

    <div className="grid items-start gap-5 lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-9">
        <KPIEvaluationForm
          definitions={definitions}
          evaluation={evaluation}
          editable
          mode="manager"
          validationErrors={validationErrors}
          onEvaluationChange={(next) => {
            setEvaluation(next);
            if (validationErrors.length) setValidationErrors([]);
          }}
        />
      </div>
      <div className="min-w-0 lg:col-span-3">
        {timelineError
          ? <aside className="rounded-2xl border border-[rgb(var(--color-border))] bg-[rgb(var(--color-surface))] p-5 text-sm text-[rgb(var(--color-muted))]">{timelineError}</aside>
          : <EvaluationTimeline timeline={timeline} />}
      </div>
    </div>

    <div className="flex flex-wrap justify-end gap-3">
      <button type="button" onClick={() => void saveDraft()} disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[rgb(var(--color-border))] bg-[rgb(var(--color-surface))] px-5 py-2.5 text-sm font-semibold text-[rgb(var(--color-text))] transition hover:bg-[rgb(var(--color-page))] disabled:cursor-not-allowed disabled:opacity-60">
        {saving && <ReloadIcon className="h-4 w-4 animate-spin" aria-hidden="true" />}{saving ? "Đang lưu…" : "Lưu nháp"}
      </button>
      <button type="button" onClick={() => { setRejectReason(""); setPendingAction("reject"); }} disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[rgb(var(--color-accent)/.35)] px-5 py-2.5 text-sm font-semibold text-[rgb(var(--color-accent))] transition hover:bg-[rgb(var(--color-accent)/.08)] disabled:cursor-not-allowed disabled:opacity-60">Trả về</button>
      <button type="button" onClick={requestApprove} disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[rgb(var(--color-brand))] px-5 py-2.5 text-sm font-semibold text-[rgb(var(--color-on-brand))] transition hover:bg-[rgb(var(--color-brand-strong))] disabled:cursor-not-allowed disabled:opacity-60">Duyệt</button>
    </div>
    <EvaluationActionDialog
      action={pendingAction}
      busy={saving}
      comment={rejectReason}
      onCommentChange={setRejectReason}
      onCancel={() => setPendingAction(null)}
      onConfirm={() => void confirmAction()}
    />
  </div>;
}
