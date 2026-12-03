"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ReloadIcon } from "@radix-ui/react-icons";
import { notify } from "@/components/ui/Toaster";
import { kpiEvaluationFormApi } from "../services/kpiEvaluationFormApi";
import { ActionHistoty } from "../types/kpiEvaluation";
import type { FormDefinitionDto, KPIEvaluationDto } from "../types/kpiEvaluation";
import { evaluationTimelineApi } from "../services/evaluationTimelineApi";
import type { EvaluationTimelineSummaryDto } from "../types/evaluationTimeline";
import { KPIEvaluationForm, validateKpiEvaluation } from "./KPIEvaluationForm";
import { EvaluationTimeline } from "./EvaluationTimeline";
import { EvaluationActionDialog, type EvaluationAction } from "./EvaluationActionDialog";
import { handleRequestError } from "@/lib/api/errors";

export function KpiEvaluationDetail({ periodTemplateId }: { periodTemplateId: string }) {
  const router = useRouter();
  const [evaluation, setEvaluation] = useState<KPIEvaluationDto | null>(null);
  const [definitions, setDefinitions] = useState<FormDefinitionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pendingAction, setPendingAction] = useState<EvaluationAction | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [timeline, setTimeline] = useState<EvaluationTimelineSummaryDto>({ totalSteps: 0, completedSteps: 0, evaluationTimelineDTOs: [] });
  const [timelineError, setTimelineError] = useState("");
  const [timelineOpen, setTimelineOpen] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const id = Number(periodTemplateId);
    setLoading(true);
    setError("");
    setEvaluation(null);
    setDefinitions([]);
    setTimeline({ totalSteps: 0, completedSteps: 0, evaluationTimelineDTOs: [] });
    setTimelineError("");
    setValidationErrors([]);

    if (!Number.isSafeInteger(id) || id < 1) {
      setError("Mã kỳ đánh giá không hợp lệ.");
      setLoading(false);
      return () => controller.abort();
    }

    void kpiEvaluationFormApi.getMy(id, controller.signal)
      .then(async (response) => {
        if (controller.signal.aborted) return;
        const dto = response.data;
        if (!response.success || !dto?.id) throw new Error(response.message || "Không tải được bản đánh giá.");
        const normalized: KPIEvaluationDto = { ...dto, items: dto.items ?? [], extraData: dto.extraData ?? {} };
        setEvaluation(normalized);
        const [formResult, timelineResult] = await Promise.allSettled([
          kpiEvaluationFormApi.getDefinition(normalized.id, controller.signal),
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
          setTimelineError(timelineResult.status === "rejected" && timelineResult.reason instanceof Error ? timelineResult.reason.message : "Không tải được tiến trình phê duyệt.");
        }
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        const message = handleRequestError(cause, "Không tải được bản đánh giá.", controller.signal);
        if (message) {
            setError(message);
          }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [periodTemplateId]);

  const canEdit = useMemo(() => {
    const status = evaluation?.status?.toLowerCase();
    return status === "drafted" || status === "rejected";
  }, [evaluation?.status]);

  async function saveDraft() {
    if (!evaluation || !canEdit || saving) return;
    setSaving(true);
    try {
       await kpiEvaluationFormApi.reviewAction(evaluation.id, {
          Action: ActionHistoty.Submitted,
          ExtraData: evaluation.extraData,
          Items: evaluation.items.map((item) => ({
            Id: item.id,
            KPIIndicatorId: item.kpiIndicatorId,
            Score: item.score ?? 0,
            ActualValue: item.actualValue ?? null,
            UserOrganizationId: item.userOrganizationId ?? null,
          })),
          isSaveDraft: true,
        });
      notify("success", "Đã lưu nháp.");
    } catch (cause) {
      const message = cause instanceof Error && cause.message === "FORBIDDEN"
        ? "Bạn chưa có quyền lưu bản đánh giá này."
        : "Không thể lưu nháp. Vui lòng thử lại.";
      notify("error", message);
    } finally {
      setSaving(false);
    }
  }

  async function reloadCurrent() {
    if (!evaluation) return;
    const response = await kpiEvaluationFormApi.getMy(Number(periodTemplateId));
    if (!response.success || !response.data) throw new Error(response.message || "Không tải lại được bản đánh giá.");
    setEvaluation({ ...response.data, items: response.data.items ?? [], extraData: response.data.extraData ?? {} });
  }

  async function confirmAction() {
    if (!evaluation || !pendingAction || saving) return;
    const action = pendingAction;
    if (action === "submit") {
      const errors = validateKpiEvaluation(definitions, evaluation);
      setValidationErrors(errors);
      if (errors.length) {
        setPendingAction(null);
        const missingItems = errors.filter((key) => key.startsWith("item:")).length;
        const requiredFields = errors.length - missingItems;
        notify("warning", [
          requiredFields ? `Còn ${requiredFields} trường bắt buộc chưa nhập.` : "",
          missingItems ? `Còn ${missingItems} chỉ tiêu chưa nhập Giá trị thực tế.` : "",
        ].filter(Boolean).join(" "));
        return;
      }
      setValidationErrors([]);
    }

    setSaving(true);
    try {
      if (action === "submit") {
        await kpiEvaluationFormApi.reviewAction(evaluation.id, {
          Action: ActionHistoty.Submitted,
          ExtraData: evaluation.extraData,
          Items: evaluation.items.map((item) => ({
            Id: item.id,
            KPIIndicatorId: item.kpiIndicatorId,
            Score: item.score ?? 0,
            ActualValue: item.actualValue ?? null,
            UserOrganizationId: item.userOrganizationId ?? null,
          })),
        });
        setPendingAction(null);
        notify("success", "Đã gửi bản đánh giá thành công.");
        await reloadCurrent();
      } else {
        await kpiEvaluationFormApi.delete(evaluation.id);
        setPendingAction(null);
        notify("success", "Đã xóa bản đánh giá.");
        router.replace("/kpievaluation");
      }
    } catch (cause) {
       const message = handleRequestError(
              cause,
              "Bạn chưa có quyền thực hiện thao tác này.",
                );
      
                if (message) {
                  notify("error", message);
                }
                
      // const message = cause instanceof Error && cause.message === "FORBIDDEN"
      //   ? "Bạn chưa có quyền thực hiện thao tác này."
      //   : action === "submit" ? "Không thể gửi duyệt bản đánh giá. Vui lòng thử lại." : "Không thể xóa bản đánh giá. Vui lòng thử lại.";
    } finally {
      setSaving(false);
    }
  }

  function requestSubmit() {
    if (!evaluation || saving) return;
    const errors = validateKpiEvaluation(definitions, evaluation);
    setValidationErrors(errors);
    if (errors.length) {
      const missingItems = errors.filter((key) => key.startsWith("item:")).length;
      const requiredFields = errors.length - missingItems;
      notify("warning", [
        requiredFields ? `Còn ${requiredFields} trường bắt buộc chưa nhập.` : "",
        missingItems ? `Còn ${missingItems} chỉ tiêu chưa nhập Giá trị thực tế.` : "",
      ].filter(Boolean).join(" "));
      return;
    }
    setPendingAction("submit");
  }

  if (loading) return <div className="mx-auto max-w-5xl space-y-5" role="status" aria-busy="true">
    <div className="h-32 animate-pulse rounded-2xl bg-[rgb(var(--color-border)/.35)]" />
    <div className="h-72 animate-pulse rounded-2xl bg-[rgb(var(--color-border)/.35)]" />
  </div>;

  if (error || !evaluation) return <section className="mx-auto max-w-3xl rounded-2xl border border-[rgb(var(--color-border))] bg-[rgb(var(--color-surface))] p-6 shadow-[var(--shadow-card)]" role="alert">
    <h1 className="text-xl font-bold text-[rgb(var(--color-text))]">Không thể tải bản đánh giá</h1>
    <p className="mt-2 text-sm text-[rgb(var(--color-muted))]">{error || "Không tìm thấy dữ liệu bản đánh giá."}</p>
  </section>;

  return <div className="mx-auto max-w-[1400px] space-y-5">
    <section className="rounded-2xl border border-[rgb(var(--color-border))] bg-[rgb(var(--color-surface))] p-5 shadow-[var(--shadow-card)] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="text-sm font-semibold text-[rgb(var(--color-brand))]">Đánh giá KPI</span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[rgb(var(--color-text))]">{evaluation.kpiTemplateName || "Bản đánh giá KPI"}</h1>
          <p className="mt-2 text-sm text-[rgb(var(--color-muted))]">{evaluation.periodName || evaluation.period || "Kỳ đánh giá"}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-full border border-[rgb(var(--color-brand)/.3)] bg-[rgb(var(--color-brand)/.1)] px-3 py-1.5 text-xs font-semibold text-[rgb(var(--color-brand))]">{evaluation.status}</span>
          <button type="button" onClick={() => setTimelineOpen((open) => !open)} aria-expanded={timelineOpen} className="rounded-lg border border-[rgb(var(--color-border))] px-3 py-2 text-xs font-semibold text-[rgb(var(--color-text))] transition hover:bg-[rgb(var(--color-page))]">
            {timelineOpen ? "Ẩn tiến trình" : "Hiện tiến trình"}
          </button>
        </div>
      </div>
      {evaluation.rejectedReason && <p className="mt-4 rounded-xl border border-[rgb(var(--color-accent)/.25)] bg-[rgb(var(--color-accent)/.08)] p-3 text-sm text-[rgb(var(--color-text))]"><strong>Lý do từ chối:</strong> {evaluation.rejectedReason}</p>}
    </section>

    <div className="grid items-start gap-5 lg:grid-cols-12">
      <div className={timelineOpen ? "min-w-0 lg:col-span-9" : "min-w-0 lg:col-span-12"}>
        <KPIEvaluationForm definitions={definitions} evaluation={evaluation} editable={canEdit} validationErrors={validationErrors} onEvaluationChange={(next) => { setEvaluation(next); if (validationErrors.length) setValidationErrors([]); }} />
      </div>
      {timelineOpen && <div className="min-w-0 lg:col-span-3">
        {timelineError ? <aside className="rounded-2xl border border-[rgb(var(--color-border))] bg-[rgb(var(--color-surface))] p-5 text-sm text-[rgb(var(--color-muted))]">{timelineError}</aside> : <EvaluationTimeline timeline={timeline} />}
      </div>}
    </div>

    {canEdit && <div className="flex flex-wrap justify-end gap-3">
      <button type="button" onClick={() => void saveDraft()} disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[rgb(var(--color-border))] bg-[rgb(var(--color-surface))] px-5 py-2.5 text-sm font-semibold text-[rgb(var(--color-text))] transition hover:bg-[rgb(var(--color-page))] disabled:cursor-not-allowed disabled:opacity-60">
        {saving && <ReloadIcon className="h-4 w-4 animate-spin" aria-hidden="true" />}{saving ? "Đang lưu…" : "Lưu nháp"}
      </button>
      <button type="button" onClick={() => setPendingAction("delete")} disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[rgb(var(--color-accent)/.35)] px-5 py-2.5 text-sm font-semibold text-[rgb(var(--color-accent))] transition hover:bg-[rgb(var(--color-accent)/.08)] disabled:cursor-not-allowed disabled:opacity-60">Xóa</button>
      <button type="button" onClick={requestSubmit} disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[rgb(var(--color-brand))] px-5 py-2.5 text-sm font-semibold text-[rgb(var(--color-on-brand))] transition hover:bg-[rgb(var(--color-brand-strong))] disabled:cursor-not-allowed disabled:opacity-60">Gửi duyệt</button>
    </div>}
    <EvaluationActionDialog action={pendingAction} busy={saving} onCancel={() => setPendingAction(null)} onConfirm={() => void confirmAction()} />
  </div>;
}
