"use client";

import { useEffect, useState } from "react";
import {
  AppButton,
  CompanyChip,
  DataTable,
  DetailDialog,
  TagBadge,
  hashAvatarTone,
  proportional,
  type TableColumn,
} from "@/components/ds";
import { reportIcons } from "@/design-system/registries";
import { KpiScoreTrend } from "@/features/reports/components/KpiScoreTrend";
import { kpiReportApi } from "@/features/reports/services/kpiReportApi";
import type { KpiReportDetail, KpiReportFilterPayload, KpiReportItemDto } from "@/features/reports/types";
import { formatScore, scoreTierOf } from "@/features/reports/utils";
import { getInitials } from "@/lib/format/formatters";
import { getErrorMessage, isAbortError } from "@/lib/http/request";

interface PeriodResult {
  id: string;
  period: string;
  score: number | undefined;
  difference: number | undefined;
}

function Difference({ value }: { value: number | undefined }) {
  const positive = value != null && value > 0;
  return (
    <span className={`font-semibold tabular-nums ${positive ? "text-success" : "text-secondary"}`}>
      {positive ? "+" : ""}{formatScore(value)}
    </span>
  );
}

function ScoreTier({ score }: { score: number | undefined }) {
  if (score == null) return "—";
  const tier = scoreTierOf(score);
  return <TagBadge label={tier.label} tone={tier.badgeTone} />;
}

const periodColumns: TableColumn<PeriodResult>[] = [
  {
    key: "period",
    header: "Kỳ đánh giá",
    headerIcon: false,
    width: proportional(1.75, { minWidth: 150 }),
    renderCell: ({ period }) => (
      <span className="flex min-w-0 items-start gap-2 text-sm font-semibold leading-snug">
        <reportIcons.period className="mt-0.5 hidden size-4 shrink-0 text-accent sm:block" aria-hidden="true" />
        <span className="whitespace-normal [overflow-wrap:anywhere]" title={period}>
          {period}
        </span>
      </span>
    ),
  },
  {
    key: "score",
    header: "Điểm",
    headerIcon: false,
    align: "end",
    width: proportional(1.25, { minWidth: 68 }),
    renderCell: ({ score }) => (
      <div className="flex items-center justify-end gap-3">
        {score != null && (
          <div className="hidden h-1.5 flex-1 overflow-hidden rounded-full bg-track sm:block" aria-hidden="true">
            <div
              className={`h-full rounded-full ${scoreTierOf(score).barClass}`}
              style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
            />
          </div>
        )}
        <strong className="min-w-11 text-right text-sm font-extrabold tabular-nums">{formatScore(score)}</strong>
      </div>
    ),
  },
  {
    key: "difference",
    header: <span title="Chênh lệch so với điểm trung bình">So với TB</span>,
    headerIcon: false,
    align: "end",
    width: proportional(0.9, { minWidth: 82 }),
    renderCell: ({ difference }) => <Difference value={difference} />,
  },
  {
    key: "tier",
    header: "Xếp loại",
    headerIcon: false,
    align: "end",
    width: proportional(1.1, { minWidth: 128 }),
    renderCell: ({ score }) => <ScoreTier score={score} />,
  },
];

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

  const count = detail?.periods.length ?? row.evaluationCount;
  const average = detail?.avg ?? row.scoreAvg;
  const hasScore = Number.isFinite(average) && (detail
    ? detail.scores.some((score, index) => index < count && Number.isFinite(score))
    : count > 0);
  const results = detail?.periods.map((period, index) => {
    const value = detail.scores[index];
    const score = Number.isFinite(value) ? value : undefined;
    return {
      id: `${period}-${index}`,
      period,
      score,
      difference: hasScore && score != null ? Number((score - average).toFixed(2)) : undefined,
    };
  }) ?? [];
  const showTrend = results.length > 1 && results.every(({ score }) => score != null);

  const name = row.fullName?.trim() || "Chưa có tên";
  const roles = row.jobPositionName?.join(", ");
  const company = companyFullName || row.companyName;
  const types = row.evaluationTypeNames?.join(", ");

  return (
    <DetailDialog
      isOpen
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={
        <span className="inline-flex items-center gap-2.5">
          <reportIcons.detail className="size-5 text-accent" aria-hidden="true" />
          Chi tiết đánh giá KPI
        </span>
      }
      subtitle={scopeSummary}
      width={760}
      footer={<AppButton label="Đóng" variant="primary" onClick={onClose} />}
    >
      <div className="flex min-w-0 flex-col gap-4 py-1">
        <section className="flex flex-wrap items-start gap-3 px-1 sm:flex-nowrap sm:items-center" aria-label="Thông tin nhân sự">
          <span
            className="ds-avatar-grad size-12 text-base"
            data-tone={hashAvatarTone(`${name}:`)}
            aria-hidden="true"
          >
            {getInitials(name)}
          </span>
          <div className="min-w-0 flex-1 basis-3/4 [overflow-wrap:anywhere] sm:basis-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <strong className="text-lg font-extrabold leading-tight text-primary">{name}</strong>
              {row.systemsCode && <span className="text-xs font-medium tabular-nums text-secondary">{row.systemsCode}</span>}
            </div>
            {roles && <div className="mt-1 text-sm font-semibold text-primary">{roles}</div>}
            {row.departmentName && <div className="mt-0.5 text-xs text-secondary">{row.departmentName}</div>}
          </div>
          {company && (
            <div className="flex min-w-0 max-w-full flex-col pl-15 sm:max-w-[35%] sm:items-end sm:pl-0 sm:text-right">
              <CompanyChip companyCode={row.companyName} companyName={company} size="md" />
              {company !== row.companyName && <span className="mt-1 text-xs text-secondary [overflow-wrap:anywhere]">{company}</span>}
            </div>
          )}
        </section>

        <section
          className={`ds-dialog-hero grid items-center gap-4 ${showTrend ? "sm:grid-cols-[auto_1fr] sm:gap-8" : ""}`}
          aria-label="Tổng quan điểm"
        >
          <div className={`relative z-10 flex flex-wrap items-center justify-between gap-2 ${showTrend ? "sm:flex-col sm:items-start" : ""}`}>
            <div>
              <div className="text-sm font-semibold">Điểm trung bình</div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <strong className="text-[2.5rem] font-extrabold leading-none tracking-tight tabular-nums">
                  {hasScore ? formatScore(average) : "—"}
                </strong>
                <span className="text-sm font-medium opacity-80">/ 100</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              {hasScore && <ScoreTier score={average} />}
              <span>{count} kỳ</span>
            </div>
          </div>
          {showTrend && detail && <KpiScoreTrend periods={detail.periods} scores={detail.scores} />}
        </section>

        <section aria-label="Điểm từng kỳ đánh giá" className="min-w-0">
          {types && !scopeSummary.includes(types) && (
            <div className="mb-2 text-sm font-semibold text-primary">{types}</div>
          )}
          <div className={`ds-table-flush ${results.length ? "hidden sm:block" : ""}`}>
            <DataTable
              data={results}
              columns={periodColumns}
              idKey="id"
              density="compact"
              isLoading={loading}
              error={detailError}
              onRetry={() => setDetailRevision((v) => v + 1)}
              emptyTitle="Chưa có điểm từng kỳ"
              emptyDescription="Thử chọn khoảng thời gian hoặc loại đánh giá khác."
            />
          </div>
          {results.length > 0 && (
            <ul className="divide-y divide-border sm:hidden">
              {results.map(({ id, period, score, difference }) => (
                <li key={id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <div className="min-w-0">
                    <div className="font-semibold [overflow-wrap:anywhere]">{period}</div>
                    {difference != null && (
                      <div className="text-xs text-secondary">
                        <Difference value={difference} /> so với TB
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <strong className="tabular-nums">{formatScore(score)}</strong>
                    {score != null && <ScoreTier score={score} />}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </DetailDialog>
  );
}
