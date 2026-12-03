"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ReloadIcon } from "@radix-ui/react-icons";
import { notify } from "@/components/ui/Toaster";
import { handleRequestError } from "@/lib/api/errors";
import { kpiEvaluationFormApi } from "../services/kpiEvaluationFormApi";
import { evaluationTimelineApi } from "../services/evaluationTimelineApi";
import type { EvaluationTimelineSummaryDto } from "../types/evaluationTimeline";
import type { FormDefinitionDto, GeneralReviewRequest, KPIEvaluationDto } from "../types/kpiEvaluation";
import { EvaluationTimeline } from "./EvaluationTimeline";
import { EvaluationActionDialog, type EvaluationAction } from "./EvaluationActionDialog";
import { KPIEmployeeHeader } from "./KPIEmployeeHeader";
import { KPIEvaluationForm, validateKpiEvaluation } from "./KPIEvaluationForm";

type Props = { id: string; stepId: string; reviewer: "manager" | "hr" };
const emptyTimeline: EvaluationTimelineSummaryDto = { totalSteps: 0, completedSteps: 0, evaluationTimelineDTOs: [] };

export function KpiEvaluationReviewDetail({ id, stepId, reviewer }: Props) {
  const router = useRouter();
  const [evaluation, setEvaluation] = useState<KPIEvaluationDto | null>(null);
  const [definitions, setDefinitions] = useState<FormDefinitionDto[]>([]);
  const [timeline, setTimeline] = useState<EvaluationTimelineSummaryDto>(emptyTimeline);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [timelineError, setTimelineError] = useState("");
  const [timelineOpen, setTimelineOpen] = useState(true);
  const [action, setAction] = useState<EvaluationAction | null>(null);
  const [comment, setComment] = useState("");
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    const evaluationId = Number(id);
    const currentStepId = Number(stepId);
    setLoading(true);
    setError("");
    setTimelineError("");
    setEvaluation(null);
    setDefinitions([]);
    setTimeline(emptyTimeline);
    setValidationErrors([]);

    if (!Number.isSafeInteger(evaluationId) || evaluationId < 1 || !Number.isSafeInteger(currentStepId) || currentStepId < 1) {
      setError("Mã bản đánh giá hoặc bước duyệt không hợp lệ.");
      setLoading(false);
      return () => controller.abort();
    }

    void kpiEvaluationFormApi.getById(evaluationId, currentStepId, controller.signal)
      .then(async (response) => {
        if (controller.signal.aborted) return;
        const dto = response.data;
        if (!response.success || !dto?.id) throw new Error(response.message || "Không tải được bản đánh giá.");
        const normalized: KPIEvaluationDto = { ...dto, items: dto.items ?? [], extraData: dto.extraData ?? {} };
        setEvaluation(normalized);
        const [formResult, timelineResult] = await Promise.allSettled([
          kpiEvaluationFormApi.getDefinition(normalized.id, controller.signal, currentStepId, false),
          evaluationTimelineApi.getByEvaluationId(normalized.id, controller.signal),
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
          setTimelineError("Không tải được tiến trình phê duyệt.");
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(handleRequestError(cause, "Không tải được bản đánh giá.") ?? "Không tải được bản đánh giá.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });

    return () => controller.abort();
  }, [id, stepId]);

  function requestApprove() {
    if (!evaluation || busy) return;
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
    setAction("approve");
  }

  function createReviewRequest(actionType: "approve" | "draft", reason?: string): GeneralReviewRequest {
    if (!evaluation) throw new Error("Không tìm thấy bản đánh giá.");
    const formComment = Object.entries(evaluation.extraData ?? {}).find(([key]) => ["managersenior_comments", "comment"].includes(key.toLowerCase()))?.[1];
    const items = evaluation.items.map((item) => ({
      Id: item.id,
      KPIIndicatorId: item.kpiIndicatorId,
      Score: item.score ?? 0,
      ManagerActualValue: item.managerActualValue,
      ManagerScore: item.managerScore,
      ManagerNote: item.managerNote ?? "",
      ...(reviewer === "manager" ? { UserOrganizationId: item.userOrganizationId } : {}),
    }));
    return {
      Action: actionType === "draft" || actionType === "approve" ? 1 : 2,
      ...(reason !== undefined ? { Comment: reason } : formComment != null ? { Comment: String(formComment) } : {}),
      ExtraData: evaluation.extraData,
      StepId: Number(stepId),
      Items: items,
      ...(actionType === "draft" ? { isSaveDraft: true } : {}),
    };
  }

  async function saveDraft() {
    if (!evaluation || busy) return;
    setBusy(true);
    try {
      await kpiEvaluationFormApi.reviewAction(evaluation.id, createReviewRequest("draft"));
      notify("success", "Đã lưu nháp thành công.");
    } catch (cause) {
      notify("error", handleRequestError(cause, "Lưu nháp thất bại.") ?? "Lưu nháp thất bại.");
    } finally { setBusy(false); }
  }

  async function confirmAction() {
    if (!evaluation || !action || busy) return;
    const selectedAction = action;
    setBusy(true);
    try {
      if (selectedAction === "approve") {
        const errors = validateKpiEvaluation(definitions, evaluation, "manager");
        setValidationErrors(errors);
        if (errors.length) {
          setAction(null);
          notify("warning", `Còn ${errors.length} trường/chỉ tiêu cần hoàn tất trước khi duyệt.`);
          return;
        }
        await kpiEvaluationFormApi.reviewAction(evaluation.id, createReviewRequest("approve"));
        notify("success", "Đã duyệt thành công.");
      } else {
        await kpiEvaluationFormApi.reviewAction(evaluation.id, {
          Action: 2,
          Comment: comment.trim(),
          StepId: Number(stepId),
        });
        notify("success", "Đã trả về thành công.");
      }
      setAction(null);
      router.push(reviewer === "manager" ? "/manager/pending" : "/hr/pending");
    } catch (cause) {
      const fallback = selectedAction === "approve" ? "Duyệt thất bại." : "Trả về thất bại.";
      notify("error", handleRequestError(cause, fallback) ?? fallback);
    } finally { setBusy(false); }
  }

  if (loading) return <div className="mx-auto max-w-5xl space-y-5" role="status" aria-busy="true"><div className="h-32 animate-pulse rounded-2xl bg-[rgb(var(--color-border)/.35)]" /><div className="h-72 animate-pulse rounded-2xl bg-[rgb(var(--color-border)/.35)]" /></div>;
  if (error || !evaluation) return <section className="mx-auto max-w-3xl rounded-2xl border border-[rgb(var(--color-border))] bg-[rgb(var(--color-surface))] p-6 shadow-[var(--shadow-card)]" role="alert"><h1 className="text-xl font-bold text-[rgb(var(--color-text))]">Không thể tải bản đánh giá</h1><p className="mt-2 text-sm text-[rgb(var(--color-muted))]">{error || "Không tìm thấy dữ liệu bản đánh giá."}</p></section>;

  return <div className="mx-auto max-w-[1400px] space-y-5">
    <KPIEmployeeHeader
      employeeCode={evaluation.systemcodeEmployee}
      employeeName={evaluation.userFullName || evaluation.userId}
      positionName={evaluation.jobPositionName}
      managerName={evaluation.managerDirect}
      managerCode={evaluation.systemcodeDirectManager}
      managerPosition={evaluation.jobDirectManager}
    />
    <section className="rounded-2xl border border-[rgb(var(--color-border))] bg-[rgb(var(--color-surface))] p-5 shadow-[var(--shadow-card)] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><span className="text-sm font-semibold text-[rgb(var(--color-brand))]">{reviewer === "manager" ? "Quản lý đánh giá" : "HR đánh giá"}</span><h1 className="mt-2 text-2xl font-bold tracking-tight text-[rgb(var(--color-text))]">{evaluation.kpiTemplateName || "Bản đánh giá KPI"}</h1><p className="mt-2 text-sm text-[rgb(var(--color-muted))]">{evaluation.userFullName || evaluation.userId || "Nhân viên"} · {evaluation.periodName || evaluation.period || "Kỳ đánh giá"}</p></div>
        <div className="flex items-center gap-3"><span className="rounded-full border border-[rgb(var(--color-brand)/.3)] bg-[rgb(var(--color-brand)/.1)] px-3 py-1.5 text-xs font-semibold text-[rgb(var(--color-brand))]">{evaluation.status}</span><button type="button" onClick={() => setTimelineOpen((open) => !open)} aria-expanded={timelineOpen} className="rounded-lg border border-[rgb(var(--color-border))] px-3 py-2 text-xs font-semibold text-[rgb(var(--color-text))] transition hover:bg-[rgb(var(--color-page))]">{timelineOpen ? "Ẩn tiến trình" : "Hiện tiến trình"}</button></div>
      </div>
      {evaluation.rejectedReason && <p className="mt-4 rounded-xl border border-[rgb(var(--color-accent)/.25)] bg-[rgb(var(--color-accent)/.08)] p-3 text-sm text-[rgb(var(--color-text))]"><strong>Lý do từ chối:</strong> {evaluation.rejectedReason}</p>}
    </section>
    <div className="grid items-start gap-5 lg:grid-cols-12"><div className={timelineOpen ? "min-w-0 lg:col-span-9" : "min-w-0 lg:col-span-12"}><KPIEvaluationForm definitions={definitions} evaluation={evaluation} editable mode="manager" validationErrors={validationErrors} onEvaluationChange={(next) => { setEvaluation(next); if (validationErrors.length) setValidationErrors([]); }} /></div>
      {timelineOpen && <div className="min-w-0 lg:col-span-3">{timelineError ? <aside className="rounded-2xl border border-[rgb(var(--color-border))] bg-[rgb(var(--color-surface))] p-5 text-sm text-[rgb(var(--color-muted))]">{timelineError}</aside> : <EvaluationTimeline timeline={timeline} />}</div>}
    </div>
    <div className="flex flex-wrap justify-end gap-3">
      <button type="button" disabled={busy} onClick={() => router.push(reviewer === "manager" ? "/manager/pending" : "/hr/pending")} className="min-h-11 rounded-lg border border-[rgb(var(--color-border))] px-4 text-sm font-semibold text-[rgb(var(--color-text))] hover:bg-[rgb(var(--color-page))]">Quay lại danh sách</button>
      <button type="button" disabled={busy} onClick={() => void saveDraft()} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[rgb(var(--color-border))] px-4 text-sm font-semibold text-[rgb(var(--color-text))] hover:bg-[rgb(var(--color-page))]">{busy && <ReloadIcon className="h-4 w-4 animate-spin" aria-hidden="true" />}Lưu nháp</button>
      <button type="button" disabled={busy} onClick={requestApprove} className="min-h-11 rounded-lg bg-[rgb(var(--color-brand))] px-5 text-sm font-semibold text-[rgb(var(--color-on-brand))] hover:bg-[rgb(var(--color-brand-strong))]">Duyệt</button>
      <button type="button" disabled={busy} onClick={() => { setComment(""); setAction("reject"); }} className="min-h-11 rounded-lg border border-[rgb(var(--color-accent)/.35)] px-5 text-sm font-semibold text-[rgb(var(--color-accent))] hover:bg-[rgb(var(--color-accent)/.08)]">Trả về</button>
    </div>
    <EvaluationActionDialog action={action} busy={busy} comment={comment} onCommentChange={setComment} onCancel={() => setAction(null)} onConfirm={() => void confirmAction()} />
  </div>;
}
