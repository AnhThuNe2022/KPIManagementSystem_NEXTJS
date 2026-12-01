"use client";

import React, { useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AppButton, DetailDialog, TagBadge } from "@/components/ds";
import type { BackgroundJobItem } from "../types";
import { jobStatusInfo, jobTypeLabel } from "../utils";
import { BackgroundJobInspectorPane } from "./BackgroundJobInspectorPane";

export interface BackgroundJobDetailDialogProps {
  job: BackgroundJobItem | null;
  onClose: () => void;
  currentIndex?: number;
  totalInList?: number;
  hasPrev?: boolean;
  hasNext?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
}

export function BackgroundJobDetailDialog({
  job,
  onClose,
  currentIndex = -1,
  totalInList = 0,
  hasPrev = false,
  hasNext = false,
  onPrev,
  onNext,
}: BackgroundJobDetailDialogProps) {
  const statusInfo = job ? jobStatusInfo(job.status) : null;
  const showNav = totalInList > 1 && Boolean(onPrev) && Boolean(onNext);

  useEffect(() => {
    if (!job || !showNav) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable ||
          target.closest("[role='tablist']"))
      ) {
        return;
      }
      if (event.key === "ArrowLeft" && hasPrev) {
        event.preventDefault();
        onPrev?.();
      } else if (event.key === "ArrowRight" && hasNext) {
        event.preventDefault();
        onNext?.();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [hasNext, hasPrev, job, onNext, onPrev, showNav]);

  return (
    <DetailDialog
      isOpen={Boolean(job)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      width={880}
      title={job ? `Background Job #${job.id}` : "Chi tiết Background Job"}
      subtitle={job ? `${job.jobName || "—"} · ${jobTypeLabel(job.jobType)}` : undefined}
      headerEndContent={
        statusInfo ? <TagBadge tone={statusInfo.badgeVariant} label={statusInfo.label} /> : undefined
      }
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          {showNav ? (
            <div className="flex items-center gap-1.5">
              <AppButton
                label="Trước"
                variant="secondary"
                size="sm"
                icon={<ChevronLeft className="h-4 w-4" />}
                isDisabled={!hasPrev}
                onClick={onPrev}
              />
              {currentIndex >= 0 ? (
                <span className="px-2 text-xs font-semibold tabular-nums text-secondary">
                  {currentIndex + 1} / {totalInList}
                </span>
              ) : null}
              <AppButton
                label="Sau"
                variant="secondary"
                size="sm"
                endContent={<ChevronRight className="h-4 w-4" />}
                isDisabled={!hasNext}
                onClick={onNext}
              />
            </div>
          ) : (
            <span />
          )}

          <AppButton label="Đóng" variant="primary" size="sm" onClick={onClose} />
        </div>
      }
    >
      <BackgroundJobInspectorPane job={job} embeddedInDialog />
    </DetailDialog>
  );
}
