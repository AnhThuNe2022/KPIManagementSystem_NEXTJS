"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { kpiEvaluationFormApi } from "../services/kpiEvaluationFormApi";
import { evaluationTimelineApi } from "../services/evaluationTimelineApi";
import type { FormDefinitionDto, KPIEvaluationDto } from "../types/kpiEvaluation";
import type { EvaluationTimelineSummaryDto } from "../types/evaluationTimeline";
import { handleRequestError } from "@/lib/api/errors";
import { KPIEmployeeHeader } from "./KPIEmployeeHeader";
import { KPIEvaluationForm } from "./KPIEvaluationForm";
import { EvaluationTimeline } from "./EvaluationTimeline";

const emptyTimeline: EvaluationTimelineSummaryDto = { totalSteps: 0, completedSteps: 0, evaluationTimelineDTOs: [] };

export function KpiEvaluationReadOnlyDetail({ id }: { id: string }) {
  const router = useRouter();
  const [evaluation, setEvaluation] = useState<KPIEvaluationDto | null>(null);
  const [definitions, setDefinitions] = useState<FormDefinitionDto[]>([]);
  const [timeline, setTimeline] = useState<EvaluationTimelineSummaryDto>(emptyTimeline);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [timelineError, setTimelineError] = useState("");
  const [timelineOpen, setTimelineOpen] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const evaluationId = Number(id);
    setLoading(true);
    setError("");
    setTimelineError("");
    setEvaluation(null);
    setDefinitions([]);
    setTimeline(emptyTimeline);

    if (!Number.isSafeInteger(evaluationId) || evaluationId < 1) {
      setError("Mã bản đánh giá không hợp lệ.");
      setLoading(false);
      return () => controller.abort();
    }

    void kpiEvaluationFormApi.getById(evaluationId,0, controller.signal)
      .then(async (response) => {
        if (controller.signal.aborted) return;
        const dto = response.data;
        if (!response.success || !dto?.id) throw new Error(response.message || "Không tải được bản đánh giá.");
        const normalized: KPIEvaluationDto = { ...dto, items: dto.items ?? [], extraData: dto.extraData ?? {} };
        const [formResult, timelineResult] = await Promise.allSettled([
          kpiEvaluationFormApi.getDefinition(normalized.id, controller.signal, undefined, false),
          evaluationTimelineApi.getByEvaluationId(normalized.id, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        if (formResult.status === "rejected") throw formResult.reason;
        setEvaluation(normalized);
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
  }, [id]);

  if (loading) return <div className="mx-auto max-w-5xl space-y-5" role="status" aria-busy="true"><div className="h-32 animate-pulse rounded-2xl bg-[rgb(var(--color-border)/.35)]" /><div className="h-72 animate-pulse rounded-2xl bg-[rgb(var(--color-border)/.35)]" /></div>;
  if (error || !evaluation) return <section className="mx-auto max-w-3xl rounded-2xl border border-[rgb(var(--color-border))] bg-[rgb(var(--color-surface))] p-6 shadow-[var(--shadow-card)]" role="alert">
    <h1 className="text-xl font-bold text-[rgb(var(--color-text))]">Không thể tải bản đánh giá</h1>
    <p className="mt-2 text-sm text-[rgb(var(--color-muted))]">{error || "Không tìm thấy dữ liệu bản đánh giá."}</p>
    <button type="button" onClick={() => router.push("/admin/evaluationList")} className="mt-5 min-h-11 rounded-lg border border-[rgb(var(--color-border))] px-4 text-sm font-semibold text-[rgb(var(--color-text))] hover:bg-[rgb(var(--color-page))]">Quay lại danh sách</button>
  </section>;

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
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><span className="text-sm font-semibold text-[rgb(var(--color-brand))]">Chi tiết bản đánh giá</span><h1 className="mt-2 text-2xl font-bold tracking-tight text-[rgb(var(--color-text))]">{evaluation.kpiTemplateName || "Bản đánh giá KPI"}</h1><p className="mt-2 text-sm text-[rgb(var(--color-muted))]">{evaluation.userFullName || evaluation.userId || "Nhân viên"} · {evaluation.periodName || evaluation.period || "Kỳ đánh giá"}</p></div>
        <div className="flex items-center gap-3"><span className="rounded-full border border-[rgb(var(--color-brand)/.3)] bg-[rgb(var(--color-brand)/.1)] px-3 py-1.5 text-xs font-semibold text-[rgb(var(--color-brand))]">{evaluation.status}</span><button type="button" onClick={() => setTimelineOpen((open) => !open)} aria-expanded={timelineOpen} className="rounded-lg border border-[rgb(var(--color-border))] px-3 py-2 text-xs font-semibold text-[rgb(var(--color-text))] transition hover:bg-[rgb(var(--color-page))]">{timelineOpen ? "Ẩn tiến trình" : "Hiện tiến trình"}</button></div>
      </div>
    </section>
    <div className="grid items-start gap-5 lg:grid-cols-12">
      <div className={timelineOpen ? "min-w-0 lg:col-span-9" : "min-w-0 lg:col-span-12"}><KPIEvaluationForm definitions={definitions} evaluation={evaluation} editable={false} /></div>
      {timelineOpen && <div className="min-w-0 lg:col-span-3">{timelineError ? <aside className="rounded-2xl border border-[rgb(var(--color-border))] bg-[rgb(var(--color-surface))] p-5 text-sm text-[rgb(var(--color-muted))]">{timelineError}</aside> : <EvaluationTimeline timeline={timeline} />}</div>}
    </div>
  </div>;
}
