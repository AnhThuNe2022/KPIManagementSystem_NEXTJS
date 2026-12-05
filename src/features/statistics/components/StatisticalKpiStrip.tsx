"use client";

import React, { useId, useMemo } from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { AlertTriangle, Award, CheckCircle2, ClipboardList } from "lucide-react";
import { TagBadge } from "@/components/ds";
import type { KpiSummaryMetrics } from "../types";
import { buildSparklinePath } from "../utils/chartTransforms";
import { formatPercent, formatStatNumber } from "../utils/formatters";

interface StatisticalKpiStripProps {
  loading: boolean;
  summary: KpiSummaryMetrics;
  totalSpark: number[];
  doneSpark: number[];
  rejectedSpark: number[];
  scoreSpark: number[];
}

function KpiSparkline({
  points,
  tone,
}: {
  points: number[];
  tone: "blue" | "green" | "red" | "purple";
}) {
  const gradId = useId();
  const { linePath, areaPath } = useMemo(() => buildSparklinePath(points, 86, 28), [points]);

  return (
    <svg
      viewBox="0 0 86 28"
      className="h-7 w-[86px] shrink-0 overflow-visible"
      aria-hidden="true"
      data-tone={tone}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" className="ds-stats-spark-stop-top" data-tone={tone} />
          <stop offset="100%" className="ds-stats-spark-stop-bottom" data-tone={tone} />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        strokeWidth={1.8}
        strokeLinecap="round"
        className="ds-stats-spark-line"
        data-tone={tone}
      />
    </svg>
  );
}

export function StatisticalKpiStrip({
  loading,
  summary,
  totalSpark,
  doneSpark,
  rejectedSpark,
  scoreSpark,
}: StatisticalKpiStripProps) {
  return (
    <section
      aria-label="Chỉ số tổng hợp kỳ đánh giá"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* Card 1: Total */}
      <article className="ds-metric-card flex flex-col justify-between gap-2.5 p-4" data-tone="blue">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-secondary">
            <span className="ds-metric-icon" data-tone="blue">
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
            </span>
            Tổng phiếu đánh giá
          </span>
          {!loading ? <TagBadge label={`${summary.activeCompanyCount} c.ty`} tone="blue" /> : null}
        </div>
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            {loading ? (
              <Skeleton width={90} height={30} index={0} />
            ) : (
              <strong className="block text-2xl font-extrabold leading-none tracking-tight tabular-nums text-primary">
                {formatStatNumber(summary.totalReviews)}
              </strong>
            )}
            <span className="mt-1.5 block text-xs tabular-nums text-secondary">
              {summary.activeCompanyCount}/
              {summary.scopeCompanyCount || summary.activeCompanyCount} đơn vị
            </span>
          </div>
          {!loading ? <KpiSparkline points={totalSpark} tone="blue" /> : null}
        </div>
      </article>

      {/* Card 2: Completed */}
      <article className="ds-metric-card flex flex-col justify-between gap-2.5 p-4" data-tone="green">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-secondary">
            <span className="ds-metric-icon" data-tone="green">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </span>
            Đã hoàn tất / Đã duyệt
          </span>
          {!loading ? (
            <TagBadge label={`${formatStatNumber(summary.completedCount)} phiếu`} tone="green" />
          ) : null}
        </div>
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            {loading ? (
              <Skeleton width={90} height={30} index={1} />
            ) : (
              <strong className="block text-2xl font-extrabold leading-none tracking-tight tabular-nums text-primary">
                {formatPercent(summary.completedPct)}
              </strong>
            )}
            <span className="mt-1.5 block text-xs tabular-nums text-secondary">
              {formatStatNumber(summary.completedCount)} / {formatStatNumber(summary.statusTotal)}{" "}
              phiếu
            </span>
          </div>
          {!loading ? <KpiSparkline points={doneSpark} tone="green" /> : null}
        </div>
      </article>

      {/* Card 3: Rejected */}
      <article className="ds-metric-card flex flex-col justify-between gap-2.5 p-4" data-tone="red">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-secondary">
            <span className="ds-metric-icon" data-tone="red">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </span>
            Bị từ chối
          </span>
          {!loading ? <TagBadge label={formatPercent(summary.rejectedPct)} tone="red" /> : null}
        </div>
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            {loading ? (
              <Skeleton width={90} height={30} index={2} />
            ) : (
              <strong className="block text-2xl font-extrabold leading-none tracking-tight tabular-nums text-primary">
                {formatStatNumber(summary.rejectedCount)}
              </strong>
            )}
            <span className="mt-1.5 block text-xs text-secondary">
              {summary.rejectedCount > 0 ? "Cần rà soát & xử lý lại" : "Không có phiếu từ chối"}
            </span>
          </div>
          {!loading ? <KpiSparkline points={rejectedSpark} tone="red" /> : null}
        </div>
      </article>

      {/* Card 4: Rank 1.0 */}
      <article className="ds-metric-card flex flex-col justify-between gap-2.5 p-4" data-tone="purple">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-secondary">
            <span className="ds-metric-icon" data-tone="purple">
              <Award className="h-4 w-4" aria-hidden="true" />
            </span>
            Đạt mức 1.0 (Xuất sắc)
          </span>
          {!loading ? (
            <TagBadge
              label={`${formatStatNumber(summary.rank10Count)}/${formatStatNumber(summary.rankedTotal)}`}
              tone="purple"
            />
          ) : null}
        </div>
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            {loading ? (
              <Skeleton width={90} height={30} index={3} />
            ) : (
              <strong className="block text-2xl font-extrabold leading-none tracking-tight tabular-nums text-primary">
                {formatPercent(summary.rank10Pct)}
              </strong>
            )}
            <span className="mt-1.5 block text-xs tabular-nums text-secondary">
              Chưa chấm: {formatStatNumber(summary.unrankedCount)} phiếu
            </span>
          </div>
          {!loading ? <KpiSparkline points={scoreSpark} tone="purple" /> : null}
        </div>
      </article>
    </section>
  );
}
