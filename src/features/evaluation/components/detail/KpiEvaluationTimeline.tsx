"use client";

import React from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { CheckCircle2, Circle, CircleDot, Quote, XCircle } from "lucide-react";
import { InlineErrorBanner } from "@/components/ds";
import type { EvaluationTimelineStepDto, EvaluationTimelineSummaryDto } from "../../types";

type StepState = "past" | "current" | "future";

const RING_RADIUS = 48;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function resolveStepState(value: number | string | undefined): StepState {
  const s = String(value ?? "").trim().toLowerCase();
  if (s === "0" || s === "past") return "past";
  if (s === "1" || s === "current") return "current";
  return "future";
}

function formatApprovalDate(raw?: string | null): string {
  if (!raw?.trim()) return "";
  const dt = new Date(raw);
  if (!Number.isFinite(dt.getTime())) return "";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(dt);
}

function StepIcon({ step, state }: { step: EvaluationTimelineStepDto; state: StepState }) {
  const ariaLabel =
    state === "past"
      ? step.isApprove
        ? "Đã duyệt"
        : "Không được duyệt"
      : state === "current"
        ? "Đang xử lý"
        : "Chưa tới lượt";

  return (
    <span
      className="ds-eval-tl-icon relative z-[1] flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-card"
      data-state={state}
      data-approved={state === "past" ? (step.isApprove ? "true" : "false") : undefined}
      aria-label={ariaLabel}
    >
      {state === "past" ? (
        step.isApprove ? (
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        ) : (
          <XCircle className="h-4 w-4" aria-hidden="true" />
        )
      ) : state === "current" ? (
        <CircleDot className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Circle className="h-3.5 w-3.5" aria-hidden="true" />
      )}
    </span>
  );
}

export function KpiEvaluationTimeline({
  summary,
  loading = false,
  error = null,
}: {
  summary: EvaluationTimelineSummaryDto | null;
  loading?: boolean;
  error?: string | null;
}) {
  const total = Math.max(0, summary?.totalSteps ?? 0);
  const completed = Math.max(0, Math.min(summary?.completedSteps ?? 0, total));
  const progress = total > 0 ? Math.trunc((completed * 100) / total) : 0;
  const dashOffset = RING_CIRCUMFERENCE * (1 - progress / 100);
  const steps = summary?.evaluationTimelineDTOs ?? [];

  return (
    <aside
      aria-label="Tiến trình phê duyệt"
      className="ds-eval-card flex max-h-[min(560px,75dvh)] flex-col overflow-hidden lg:max-h-[calc(100dvh-var(--shell-header-height,76px)-2rem)]"
    >
      {loading ? (
        <div className="flex flex-col items-center gap-4 p-5">
          <Skeleton width={128} height={128} index={0} />
          <div className="flex w-full flex-col gap-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <Skeleton key={idx} width="100%" height={48} index={idx + 1} />
            ))}
          </div>
        </div>
      ) : error ? (
        <div className="p-5">
          <InlineErrorBanner message={error} />
        </div>
      ) : (
        <>
          <div className="shrink-0 px-5 pt-5">
            <div className="flex flex-col items-center">
              <h2 className="text-center text-[0.9375rem] font-bold tracking-wide text-secondary">
                TIẾN TRÌNH PHÊ DUYỆT
              </h2>
              <div
                className="relative mt-5 h-32 w-32"
                role="img"
                aria-label={`${progress}% hoàn thành`}
              >
                <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
                  <circle
                    cx="60"
                    cy="60"
                    r={RING_RADIUS}
                    strokeWidth="7"
                    className="ds-eval-ring-track"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r={RING_RADIUS}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={dashOffset}
                    className="ds-eval-ring-progress"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-3xl font-bold tracking-tight tabular-nums text-accent">
                  {progress}
                  <span className="ml-0.5 text-xl">%</span>
                </span>
              </div>
              <p className="mt-3 text-xs font-medium tabular-nums text-secondary">
                {completed}/{total} bước đã hoàn thành
              </p>
            </div>

            <div className="mt-5 border-t border-dashed border-border" />
          </div>

          <div className="ds-eval-tl-scroll px-5 py-5">
            {steps.length > 0 ? (
              <ol className="m-0 list-none space-y-0 p-0">
                {steps.map((step, index) => {
                  const state = resolveStepState(step.timelineType);
                  const changedOutsideFlow =
                    step.actionStatus?.trim().toLowerCase() === "changestatus";
                  const formattedDate = formatApprovalDate(step.approvalDate);
                  const statusLabel = changedOutsideFlow
                    ? "Chuyển ngoài quy trình"
                    : step.displayStatus?.trim() || step.status?.trim() || "";
                  const actorName = step.userName?.trim() || step.fullName?.trim() || "---";

                  return (
                    <li
                      key={step.id ?? `${step.templateLevelId}-${step.userId ?? index}-${index}`}
                      className="flex gap-3"
                    >
                      <div className="flex w-5 shrink-0 flex-col items-center">
                        <StepIcon step={step} state={state} />
                        {index < steps.length - 1 ? (
                          <span
                            className="my-1 w-0.5 flex-1 rounded-full bg-border data-[state=past]:bg-[color-mix(in_srgb,var(--color-accent)_58%,transparent)]"
                            data-state={state}
                            aria-hidden="true"
                          />
                        ) : null}
                      </div>

                      <div
                        className={`min-w-0 flex-1 ${index === steps.length - 1 ? "pb-0" : "pb-5"}`}
                      >
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                          <p
                            className={`flex min-w-0 flex-[1_1_7rem] flex-wrap items-baseline gap-x-1 text-sm font-bold wrap-anywhere ${
                              state === "current" ? "text-accent" : "text-primary"
                            }`}
                          >
                            {actorName}
                            {step.systemCode?.trim() ? (
                              <span className="text-xs font-normal text-secondary">
                                ({step.systemCode.trim()})
                              </span>
                            ) : null}
                          </p>
                          {formattedDate ? (
                            <time className="shrink-0 text-xs whitespace-nowrap tabular-nums text-secondary">
                              {formattedDate}
                            </time>
                          ) : null}
                        </div>

                        {statusLabel ? (
                          <p
                            className="mt-1 text-xs font-bold tracking-wide data-[state=current]:text-accent data-[state=future]:text-secondary data-[state=past]:data-[approved=false]:text-error data-[state=past]:data-[approved=true]:text-accent"
                            data-state={state}
                            data-approved={
                              state === "past" ? (step.isApprove ? "true" : "false") : undefined
                            }
                          >
                            {statusLabel}
                          </p>
                        ) : null}

                        {step.message?.trim() ? (
                          <div className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-secondary">
                            <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
                            <p className="whitespace-pre-line break-words">{step.message.trim()}</p>
                          </div>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="text-center text-sm text-secondary">Chưa có bước phê duyệt.</p>
            )}
          </div>
        </>
      )}
    </aside>
  );
}
