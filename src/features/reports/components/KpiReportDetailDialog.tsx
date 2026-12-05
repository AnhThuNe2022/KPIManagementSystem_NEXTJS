"use client";

import React, { useEffect, useState } from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { BarChart3, Briefcase, Building2, Calendar, ListOrdered } from "lucide-react";
import {
  AppButton,
  CompanyChip,
  DetailDialog,
  InlineErrorBanner,
  TagBadge,
  UserIdentityCell,
} from "@/components/ds";
import { getErrorMessage, isAbortError } from "@/lib/http/request";
import { kpiReportApi } from "../services/kpiReportApi";
import type { KpiReportDetail, KpiReportFilterPayload, KpiReportItemDto } from "../types";
import { formatScore, roleBadgeTone, scoreTierOf } from "../utils";

interface KpiReportDetailDialogProps {
  row: KpiReportItemDto;
  filters: KpiReportFilterPayload;
  companyFullName?: string;
  scopeSummary: string;
  onClose: () => void;
}

export function KpiReportDetailDialog({
  row,
  filters,
  companyFullName,
  scopeSummary,
  onClose,
}: KpiReportDetailDialogProps) {
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<KpiReportDetail | null>(null);
  const [detailError, setDetailError] = useState("");
  const [detailRevision, setDetailRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setDetail(null);
    setDetailError("");

    kpiReportApi
      .getDetail(row.userId, filters, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setDetail(result);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted && !isAbortError(cause)) {
          setDetailError(
            getErrorMessage(cause, "Không tải được điểm từng kỳ. Vui lòng thử lại."),
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [row.userId, filters, detailRevision]);

  const average = detail?.avg ?? row.scoreAvg;
  const hasScore = Number.isFinite(average);
  const scorePercent = hasScore ? Math.max(0, Math.min(100, average)) : 0;
  const scoreMeta = hasScore ? scoreTierOf(scorePercent) : null;
  const evaluationCount = detail?.periods.length ?? row.evaluationCount;

  const periodCount = detail ? Math.min(detail.periods.length, detail.scores.length || detail.periods.length) : 0;

  return (
    <DetailDialog
      isOpen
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
                {hasScore ? formatScore(average) : "—"}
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
                aria-label={`Điểm trung bình ${formatScore(average)} trên 100`}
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
                {evaluationCount}
              </strong>
              <span className="text-sm font-medium text-secondary">kỳ</span>
            </div>
            <p className="text-xs leading-relaxed text-secondary">
              {(row.evaluationTypeNames ?? []).join(" · ") || "—"}
            </p>
          </div>
        </section>

        <section
          className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4"
          aria-labelledby="hr-reports-period-title"
        >
          <div className="flex items-center justify-between gap-2">
            <h3
              id="hr-reports-period-title"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-primary"
            >
              <ListOrdered className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>Điểm từng kỳ đánh giá</span>
            </h3>
            {detail && !loading ? (
              <TagBadge label={`${detail.periods.length} kỳ`} tone="blue" />
            ) : null}
          </div>

          {loading ? (
            <div className="flex flex-col gap-2" aria-label="Đang tải điểm từng kỳ">
              {Array.from({ length: 3 }).map((_, idx) => (
                <Skeleton key={idx} width="100%" height={34} index={idx} />
              ))}
            </div>
          ) : detailError ? (
            <InlineErrorBanner
              message={detailError}
              onRetry={() => setDetailRevision((v) => v + 1)}
            />
          ) : detail && periodCount > 0 ? (
            <div className="flex flex-col divide-y divide-border rounded-lg border border-border">
              {detail.periods.slice(0, periodCount).map((period, index) => {
                const score = index < detail.scores.length ? detail.scores[index] : undefined;
                const valid = typeof score === "number" && Number.isFinite(score);
                const pct = valid ? Math.max(0, Math.min(100, score)) : 0;
                const meta = valid ? scoreTierOf(pct) : null;
                return (
                  <div
                    key={`${period}:${index}`}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
                  >
                    <span
                      className="min-w-0 flex-1 truncate font-medium text-primary"
                      title={period}
                    >
                      {period}
                    </span>
                    <div className="flex shrink-0 items-center gap-2.5">
                      {meta ? (
                        <div
                          className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-track sm:block"
                          aria-hidden="true"
                        >
                          <div
                            className={`h-full rounded-full ${meta.barClass}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      ) : null}
                      <strong
                        className={`min-w-12 text-right font-bold tabular-nums ${
                          meta ? meta.textClass : "text-secondary"
                        }`}
                      >
                        {formatScore(score)}
                      </strong>
                      {meta ? (
                        <span className="hidden sm:inline-flex">
                          <TagBadge label={meta.label} tone={meta.badgeTone} />
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="rounded-lg border border-border bg-muted/25 px-3.5 py-3 text-center text-xs text-secondary">
              Không có điểm từng kỳ cho bộ lọc hiện tại.
            </p>
          )}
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
                  {row.jobPositionName.map((position, idx) => (
                    <TagBadge
                      key={`${position}-${idx}`}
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
    </DetailDialog>
  );
}
