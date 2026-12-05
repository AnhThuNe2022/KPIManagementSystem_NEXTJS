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
  eyebrow: string;
  title: string;
  subtitle?: string | null;
  rejectedLabel?: string;
  hasDock?: boolean;
  dockAriaLabel?: string;
  dockContent?: ReactNode;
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
  eyebrow,
  title,
  subtitle,
  rejectedLabel = "Lý do trả về",
  hasDock = false,
  dockAriaLabel,
  dockContent,
  children,
}: KpiEvaluationShellProps) {
  const [showTimeline, setShowTimeline] = useState(true);

  return (
    <PageFrame>
      {loading ? (
        <div className="mx-auto w-full max-w-5xl space-y-5" role="status" aria-busy="true">
          <Skeleton width="100%" height={128} index={0} />
          <Skeleton width="100%" height={288} index={1} />
        </div>
      ) : error || !evaluation ? (
        <section
          className="ds-eval-card mx-auto w-full max-w-3xl space-y-4 p-6 sm:p-8"
          role="alert"
        >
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
        <div className="ds-eval-shell" data-has-dock={hasDock ? "true" : undefined}>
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

          {showEmployeeHeader ? <KpiEmployeeHeader evaluation={evaluation} /> : null}

          <section className="ds-eval-card p-5 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <span className="text-sm font-semibold text-accent">{eyebrow}</span>
                <h1 className="mt-2 text-2xl font-bold tracking-tight text-primary">{title}</h1>
                {subtitle ? <p className="mt-2 text-sm text-secondary">{subtitle}</p> : null}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {evaluation.status ? (
                  <EvaluationStatusBadge status={evaluation.status} />
                ) : null}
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
              </div>
            </div>

            {evaluation.rejectedReason?.trim() ? (
              <p role="alert" className="ds-eval-reject-note">
                <strong>{rejectedLabel}:</strong> {evaluation.rejectedReason.trim()}
              </p>
            ) : null}
          </section>

          <div className="grid items-start gap-5 lg:grid-cols-12">
            <div className={showTimeline ? "min-w-0 lg:col-span-9" : "min-w-0 lg:col-span-12"}>
              {children}
            </div>

            {showTimeline ? (
              <div className="ds-eval-tl-sticky min-w-0 lg:col-span-3">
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
      )}
    </PageFrame>
  );
}
