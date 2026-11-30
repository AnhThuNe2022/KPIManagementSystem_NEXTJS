"use client";

import React from "react";
import { BarChart3, Briefcase, Building2, Calendar } from "lucide-react";
import {
  AppButton,
  CompanyChip,
  DetailDialog,
  TagBadge,
  UserIdentityCell,
} from "@/components/ds";
import {
  formatScore,
  roleBadgeTone,
  scoreTierOf,
  type KpiReportItemDto,
} from "../types";

interface KpiReportDetailDialogProps {
  row: KpiReportItemDto | null;
  companyFullName?: string;
  scopeSummary: string;
  onClose: () => void;
}

export function KpiReportDetailDialog({
  row,
  companyFullName,
  scopeSummary,
  onClose,
}: KpiReportDetailDialogProps) {
  const hasScore = row ? Number.isFinite(row.scoreAvg) : false;
  const scorePercent = row && hasScore ? Math.max(0, Math.min(100, row.scoreAvg)) : 0;
  const scoreMeta = hasScore ? scoreTierOf(scorePercent) : null;

  return (
    <DetailDialog
      isOpen={Boolean(row)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={
        <span className="inline-flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-accent" aria-hidden="true" />
          <span>Chi tiết các bản đánh giá</span>
        </span>
      }
      subtitle={scopeSummary}
      width={680}
      footer={<AppButton label="Đóng" variant="primary" onClick={onClose} />}
    >
      {row ? (
        <div className="flex flex-col gap-4 py-1">
          <section
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-muted/40 p-4"
            aria-label="Thông tin nhân sự"
          >
            <UserIdentityCell
              name={row.fullName}
              code={row.systemsCode}
              department={row.departmentName}
              size="md"
            />
            <div className="shrink-0">
              <CompanyChip
                companyCode={row.companyName}
                companyName={companyFullName || row.companyName}
                size="md"
              />
            </div>
          </section>

          <section
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
            aria-label="Tổng quan điểm"
          >
            <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-surface p-4">
              <span className="text-xs font-semibold text-secondary">
                Điểm trung bình theo kỳ
              </span>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <strong
                  className={`text-3xl font-extrabold tracking-tight tabular-nums ${
                    scoreMeta ? scoreMeta.textClass : "text-primary"
                  }`}
                >
                  {hasScore ? formatScore(row.scoreAvg) : "—"}
                </strong>
                {scoreMeta ? (
                  <TagBadge label={scoreMeta.label} tone={scoreMeta.badgeTone} />
                ) : null}
              </div>
              {scoreMeta ? (
                <div
                  className="h-2 w-full overflow-hidden rounded-full bg-track"
                  role="progressbar"
                  aria-valuenow={Math.round(scorePercent)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Điểm trung bình ${formatScore(row.scoreAvg)} trên 100`}
                >
                  <div
                    className={`h-full rounded-full transition-all ${scoreMeta.barClass}`}
                    style={{ width: `${scorePercent}%` }}
                  />
                </div>
              ) : null}
            </div>

            <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary">
                <Calendar className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Số kỳ đã đánh giá
              </span>
              <div className="flex items-baseline gap-1.5">
                <strong className="text-3xl font-extrabold tracking-tight tabular-nums text-primary">
                  {row.evaluationCount}
                </strong>
                <span className="text-sm font-medium text-secondary">kỳ</span>
              </div>
              <p className="text-xs leading-relaxed text-secondary">
                {(row.evaluationTypeNames ?? []).join(" · ") || "—"}
              </p>
            </div>
          </section>

          <dl className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-surface p-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <dt className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary">
                <Briefcase className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Chức vụ
              </dt>
              <dd>
                {row.jobPositionName?.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {row.jobPositionName.map((position) => (
                      <TagBadge
                        key={position}
                        label={position}
                        tone={roleBadgeTone(position)}
                      />
                    ))}
                  </div>
                ) : (
                  <span className="text-sm text-secondary">—</span>
                )}
              </dd>
            </div>

            <div className="flex flex-col gap-1.5">
              <dt className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary">
                <Building2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Đơn vị công tác
              </dt>
              <dd className="text-sm font-medium text-primary">
                {companyFullName || row.companyName || "—"}
              </dd>
            </div>
          </dl>
        </div>
      ) : null}
    </DetailDialog>
  );
}
