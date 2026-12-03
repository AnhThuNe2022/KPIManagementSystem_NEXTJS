"use client";

import { CheckCircledIcon, CircleIcon, CrossCircledIcon, DotFilledIcon, QuoteIcon } from "@radix-ui/react-icons";
import type { EvaluationTimelineStepDto, EvaluationTimelineSummaryDto } from "../types/evaluationTimeline";

type Props = { timeline: EvaluationTimelineSummaryDto };
type TimelineState = "past" | "current" | "future";

function timelineState(value: number | string): TimelineState {
  const state = String(value).toLowerCase();
  if (state === "0" || state === "past") return "past";
  if (state === "1" || state === "current") return "current";
  return "future";
}


function approvalDate(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
}

function StepIcon({ step, state }: { step: EvaluationTimelineStepDto; state: TimelineState }) {
  const className = state === "past"
    ? step.isApprove ? "text-[rgb(var(--color-brand))]" : "text-[rgb(var(--color-accent))]"
    : state === "current" ? "timeline-current-icon text-[rgb(var(--color-brand))]" : "text-[rgb(var(--color-muted))] opacity-50";
  const icon = state === "past"
    ? step.isApprove ? <CheckCircledIcon /> : <CrossCircledIcon />
    : state === "current" ? <DotFilledIcon /> : <CircleIcon />;
  return <span className={`relative z-10 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[rgb(var(--color-surface))] ${className}`} aria-label={state === "past" ? step.isApprove ? "Đã duyệt" : "Không được duyệt" : state === "current" ? "Đang xử lý" : "Chưa tới lượt"}>{icon}</span>;
}

export function EvaluationTimeline({ timeline }: Props) {
  const total = Math.max(0, timeline.totalSteps ?? 0);
  const completed = Math.max(0, Math.min(timeline.completedSteps ?? 0, total));
  const progress = total ? Math.trunc(completed * 100 / total) : 0;
  const steps = timeline.evaluationTimelineDTOs ?? [];
  const circumference = 2 * Math.PI * 48;

  return <aside className="rounded-2xl border border-[rgb(var(--color-border))] bg-[rgb(var(--color-surface))] p-5 shadow-[var(--shadow-card)]" aria-label="Tiến trình phê duyệt">
    <div className="flex flex-col items-center">
      <h2 className="text-center text-sm font-bold tracking-wide text-[rgb(var(--color-muted))]">TIẾN TRÌNH PHÊ DUYỆT</h2>
      <div className="relative mt-5 h-32 w-32" role="img" aria-label={`${progress}% hoàn thành`}>
        <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="48" fill="none" stroke="rgb(var(--color-border))" strokeWidth="7" />
          <circle cx="60" cy="60" r="48" fill="none" stroke="rgb(var(--color-brand))" strokeWidth="7" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress / 100)} className="transition-[stroke-dashoffset] duration-700" />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-3xl font-bold tracking-tight text-[rgb(var(--color-brand))]">{progress}<span className="ml-0.5 text-xl">%</span></span>
      </div>
      <p className="mt-3 text-xs font-medium text-[rgb(var(--color-muted))]">{completed}/{total} bước đã hoàn thành</p>
    </div>

    <div className="my-5 border-t border-dashed border-[rgb(var(--color-border))]" />

    {steps.length ? <ol className="space-y-0">
      {steps.map((step, index) => {
        const state = timelineState(step.timelineType);
        const changedOutsideFlow = step.actionStatus?.toLowerCase() === "changestatus";
        return <li key={step.id ?? `${step.templateLevelId}-${step.userId ?? index}`} className="flex gap-3">
          <div className="flex w-5 shrink-0 flex-col items-center">
            <StepIcon step={step} state={state} />
            {index < steps.length - 1 && <span className={`my-1 w-0.5 flex-1 rounded-full ${state === "past" ? "bg-[rgb(var(--color-brand)/.6)]" : "bg-[rgb(var(--color-border))]"}`} />}
          </div>
          <div className={`min-w-0 flex-1 pb-5 ${index === steps.length - 1 ? "pb-0" : ""}`}>
            <div className="flex items-start justify-between gap-2">
              <p className={`min-w-0 text-sm font-bold ${state === "current" ? "text-[rgb(var(--color-brand))]" : "text-[rgb(var(--color-text))]"}`}>
                {step.userName || step.fullName || "---"}
                {step.systemCode && <span className="ml-1 text-xs font-normal text-[rgb(var(--color-muted))]">({step.systemCode})</span>}
              </p>
              {step.approvalDate && <time className="shrink-0 text-[11px] text-[rgb(var(--color-muted))]">{approvalDate(step.approvalDate)}</time>}
            </div>
            <p className={`mt-1 text-xs font-bold tracking-wide ${state === "past" ? step.isApprove ? "text-[rgb(var(--color-brand))]" : "text-[rgb(var(--color-accent))]" : state === "current" ? "text-[rgb(var(--color-brand))]" : "text-[rgb(var(--color-muted))]"}`}>
              {changedOutsideFlow ? "Chuyển ngoài quy trình" : step.displayStatus}
            </p>
            {step.message && <div className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-[rgb(var(--color-muted))]">
              <QuoteIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
              <p className="whitespace-pre-line break-words">{step.message}</p>
            </div>}
          </div>
        </li>;
      })}
    </ol> : <p className="text-center text-sm text-[rgb(var(--color-muted))]">Chưa có bước phê duyệt.</p>}
    <style jsx>{`
      .timeline-current-icon { animation: timeline-pulse 2s infinite; border-radius: 9999px; }
      @keyframes timeline-pulse {
        0% { box-shadow: 0 0 0 0 rgb(var(--color-brand) / .35); }
        70% { box-shadow: 0 0 0 6px rgb(var(--color-brand) / 0); }
        100% { box-shadow: 0 0 0 0 rgb(var(--color-brand) / 0); }
      }
    `}</style>
  </aside>;
}
