"use client";

import React, { useState, type ReactNode } from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { ArrowLeft, PanelRightClose, PanelRightOpen } from "lucide-react";
import {
  AppButton,
  EvaluationStatusBadge,
  InlineErrorBanner,
  PageFrame,
} from "@/components/ds";
import type { EvaluationTimelineSummaryDto, KPIEvaluationDto } from "../../types";
import { KpiEmployeeHeader } from "./KpiEmployeeHeader";
import { KpiEvaluationTimeline } from "./KpiEvaluationTimeline";

interface KpiEvaluationShellProps {
  loading: boolean;
  error: string;
  evaluation: KPIEvaluationDto | null;
  timeline: EvaluationTimelineSummaryDto | null;
  timelineError: string | null;
  canRetry: boolean;
  onRetry: () => void;
  backLabel: string;
  backHref?: string;
  onBack?: () => void;
  errorBackLabel?: string;
  errorBackHref?: string;
  onErrorBack?: () => void;
  showEmployeeHeader?: boolean;
  enableTimeline?: boolean;
  defaultShowTimeline?: boolean;
  headerBadges?: ReactNode;
  eyebrow: string;
  title: string;
  subtitle?: string | null;
  rejectedLabel?: string;
  hasDock?: boolean;
  dockAriaLabel?: string;
  dockContent?: ReactNode;
  embedded?: boolean;
  children: ReactNode;
}

export function KpiEvaluationShell({
  loading,
  error,
  evaluation,
  timeline,
  timelineError,
  canRetry,
  onRetry,
  backLabel,
  backHref,
  onBack,
  errorBackLabel,
  errorBackHref,
  onErrorBack,
  showEmployeeHeader = false,
  enableTimeline = true,
  defaultShowTimeline = true,
  headerBadges,
  eyebrow,
  title,
  subtitle,
  rejectedLabel = "Lý do trả về",
  hasDock = false,
  dockAriaLabel,
  dockContent,
  embedded = false,
  children,
}: KpiEvaluationShellProps) {
  const [showTimeline, setShowTimeline] = useState(defaultShowTimeline);
  const timelineVisible = enableTimeline && showTimeline;

  const content = loading ? (
    <div className="w-full space-y-5" role="status" aria-busy="true">
      <Skeleton width="100%" height={128} index={0} />
      <Skeleton width="100%" height={288} index={1} />
    </div>
  ) : error || !evaluation ? (
    <section className="ds-eval-card w-full space-y-4 p-6 sm:p-8" role="alert">
      <InlineErrorBanner
        title="Không thể tải bản đánh giá"
        message={error || "Không tìm thấy dữ liệu bản đánh giá."}
        onRetry={canRetry ? onRetry : undefined}
      />
      <div>
        <AppButton
          label={errorBackLabel ?? backLabel}
          variant="secondary"
          icon={<ArrowLeft className="h-4 w-4" />}
          href={onErrorBack ? undefined : errorBackHref ?? backHref}
          onClick={onErrorBack}
        />
      </div>
    </section>
  ) : (
    <div
      className="flex w-full max-w-none flex-col gap-5 data-[has-dock=true]:pb-[5.75rem] max-[768px]:data-[has-dock=true]:pb-[7.25rem]"
      data-has-dock={hasDock ? "true" : undefined}
    >
      {!embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <AppButton
            label={backLabel}
            variant="ghost"
            size="sm"
            icon={<ArrowLeft className="h-4 w-4" />}
            href={onBack ? undefined : backHref}
            onClick={onBack}
          />
        </div>
      ) : null}

      {showEmployeeHeader ? <KpiEmployeeHeader evaluation={evaluation} /> : null}

      <section className="ds-eval-card border-t-4 border-t-[var(--eval-group-bg)] p-4 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 basis-[240px]">
            <span className="inline-flex items-center rounded-md bg-[var(--eval-total-bg)] px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-[var(--eval-section-title)]">
              {eyebrow}
            </span>
            <h1 className="mt-2 break-words text-xl font-bold tracking-tight text-[var(--color-text-accent)] sm:text-2xl">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-1.5 break-words text-sm font-medium text-secondary">{subtitle}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            {headerBadges}
            {evaluation.status || evaluation.displayStatus ? (
              <EvaluationStatusBadge
                status={evaluation.status}
                displayLabel={evaluation.displayStatus}
              />
            ) : null}
            {enableTimeline ? (
              <AppButton
                label={showTimeline ? "Ẩn tiến trình" : "Hiện tiến trình"}
                variant="secondary"
                size="sm"
                icon={
                  showTimeline ? (
                    <PanelRightClose className="h-4 w-4" />
                  ) : (
                    <PanelRightOpen className="h-4 w-4" />
                  )
                }
                onClick={() => setShowTimeline((prev) => !prev)}
              />
            ) : null}
          </div>
        </div>

        {evaluation.rejectedReason?.trim() ? (
          <p
            role="alert"
            className="mt-4 rounded-[12px] border border-[color-mix(in_srgb,var(--color-border-error)_42%,transparent)] bg-[color-mix(in_srgb,var(--color-error)_10%,transparent)] px-4 py-3 text-sm text-primary"
          >
            <strong>{rejectedLabel}:</strong> {evaluation.rejectedReason.trim()}
          </p>
        ) : null}
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-12">
        <div className={timelineVisible ? "min-w-0 lg:col-span-9" : "min-w-0 lg:col-span-12"}>
          {children}
        </div>

        {timelineVisible ? (
          <div className="min-w-0 lg:sticky lg:top-[calc(var(--shell-header-height,76px)+1rem)] lg:col-span-3">
            <KpiEvaluationTimeline summary={timeline} error={timelineError} />
          </div>
        ) : null}
      </div>

      {hasDock && dockContent ? (
        <div className="ds-eval-dock" role="region" aria-label={dockAriaLabel}>
          <div className="ds-eval-dock-bar">{dockContent}</div>
        </div>
      ) : null}
    </div>
  );

  return embedded ? content : <PageFrame>{content}</PageFrame>;
}
