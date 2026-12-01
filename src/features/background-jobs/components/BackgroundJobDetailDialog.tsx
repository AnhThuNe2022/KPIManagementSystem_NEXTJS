"use client";

import React from "react";
import { AppButton, DetailDialog, TagBadge } from "@/components/ds";
import type { BackgroundJobItem } from "../types";
import { jobStatusInfo, jobTypeLabel } from "../utils";
import { BackgroundJobInspectorPane } from "./BackgroundJobInspectorPane";

export function BackgroundJobDetailDialog({
  job,
  onClose,
}: {
  job: BackgroundJobItem | null;
  onClose: () => void;
}) {
  const statusInfo = job ? jobStatusInfo(job.status) : null;

  return (
    <DetailDialog
      isOpen={Boolean(job)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      width={820}
      title={job ? `Background Job #${job.id}` : "Chi tiết Background Job"}
      subtitle={job ? `${job.jobName || "—"} · ${jobTypeLabel(job.jobType)}` : undefined}
      headerEndContent={
        statusInfo ? <TagBadge tone={statusInfo.badgeVariant} label={statusInfo.label} /> : undefined
      }
      footer={<AppButton label="Đóng" variant="primary" onClick={onClose} />}
    >
      <BackgroundJobInspectorPane job={job} embeddedInDialog />
    </DetailDialog>
  );
}
