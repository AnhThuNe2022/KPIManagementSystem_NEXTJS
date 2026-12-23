"use client";

import React from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { BarChart3 } from "lucide-react";
import { STATS_NUMBER_FORMATTER } from "@/features/statistics/constants";
import type { KpiSummaryMetrics } from "@/features/statistics/types";
import { formatPercent } from "@/features/statistics/utils/formatters";
import { useAnimatedProgress } from "../hooks/useCountUp";
import type { DashboardScoreTierItem } from "../types";

interface DashboardScoreDistributionCardProps {
  loading: boolean;
  restricted: boolean;
  kpiSummary: KpiSummaryMetrics;
  statusToneCounts: {
    done: number;
    reviewing: number;
    draft: number;
    rejected: number;
  };
  tiers: DashboardScoreTierItem[];
  totalCount: number;
}

const DIST_DONUT_R = 35;
const DIST_DONUT_CIRC = 2 * Math.PI * DIST_DONUT_R;
const DIST_DONUT_GAP = 4.5;

const TIER_FILL_TONE_CLASSES: Record<DashboardScoreTierItem["tone"], string> = {
  green: "bg-[var(--ribbon-green-dot)]",
  blue: "bg-[var(--ribbon-blue-dot)]",
  orange: "bg-[var(--ribbon-orange-dot)]",
  red: "bg-[var(--ribbon-red-dot)]",
  neutral: "bg-[var(--ribbon-neutral-dot)]",
};

export function DashboardScoreTierBars({
  tiers,
  progress,
  animateEntrance = false,
}: {
  tiers: DashboardScoreTierItem[];
  progress: number;
  animateEntrance?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col justify-between gap-[0.65rem]">
      {tiers.map((tier, idx) => (
        <div
          key={tier.key}
          className={`flex flex-col gap-1${animateEntrance ? " ds-dash-rail-item-enter" : ""}`}
          style={animateEntrance ? { animationDelay: `${120 + idx * 50}ms` } : undefined}
          title={`${tier.label}: ${STATS_NUMBER_FORMATTER.format(tier.count)} hồ sơ (${formatPercent(tier.sharePct)})`}
        >
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="flex min-w-0 items-center gap-1.5 font-medium text-secondary">
              <span className="ds-dash-viz-dot" data-tone={tier.tone} aria-hidden="true" />
              <span className="truncate">{tier.label}</span>
            </span>
            <span className="flex shrink-0 items-baseline gap-1.5 tabular-nums">
              <strong className="font-bold text-primary">
                {STATS_NUMBER_FORMATTER.format(Math.round(tier.count * progress))}
              </strong>
              <span className="text-[11px] font-medium text-secondary">
                {Math.round(tier.sharePct * progress)}%
              </span>
            </span>
          </div>
          <div
            className="h-[7px] w-full overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label={tier.label}
            aria-valuenow={Math.round(tier.sharePct)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span
              className={`block h-full rounded-full transition-[width] duration-300 ease-out ${TIER_FILL_TONE_CLASSES[tier.tone]}`}
              style={{
                width: `${tier.barPct}%`,
                transform: `scaleX(${progress})`,
                transformOrigin: "left center",
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DashboardScoreDistributionCard({
  loading,
  restricted,
  kpiSummary,
  statusToneCounts,
  tiers,
  totalCount,
}: DashboardScoreDistributionCardProps) {
  const orgDoneCount = statusToneCounts.done;
  const orgWaitCount = statusToneCounts.reviewing;
  const orgOtherCount = statusToneCounts.draft + statusToneCounts.rejected;
  const orgTotal = orgDoneCount + orgWaitCount + orgOtherCount;
  const orgDenom = Math.max(1, orgTotal);
  const orgDonePct = orgTotal > 0 ? (orgDoneCount / orgDenom) * 100 : 0;
  const orgWaitPct = orgTotal > 0 ? (orgWaitCount / orgDenom) * 100 : 0;
  const orgOtherPct = orgTotal > 0 ? Math.max(0, 100 - orgDonePct - orgWaitPct) : 0;

  const hasAnyData = totalCount > 0 || orgTotal > 0;

  const barProgress = useAnimatedProgress({
    active: !loading && !restricted && hasAnyData,
    durationMs: 700,
    delayMs: 90,
    replayKey: `${orgTotal}:${orgDoneCount}:${totalCount}:${tiers.map((t) => `${t.key}:${t.count}`).join("|")}`,
  });

  const rankedCount = tiers
    .filter((t) => t.key !== "unranked")
    .reduce((acc, t) => acc + t.count, 0);
  const rankedPct = totalCount > 0 ? (rankedCount / totalCount) * 100 : 0;

  const nonZeroTiers = tiers.filter((t) => t.count > 0 && totalCount > 0);
  const effectiveGap = nonZeroTiers.length > 1 ? DIST_DONUT_GAP : 0;

  let cumulativeLen = 0;
  const donutSegments = nonZeroTiers.map((tier) => {
    const fullLen = (tier.count / totalCount) * DIST_DONUT_CIRC;
    const drawLen = Math.max(0, fullLen - effectiveGap) * barProgress;
    const offset = -(cumulativeLen + effectiveGap * 0.5 * barProgress);
    cumulativeLen += fullLen * barProgress;
    return {
      key: tier.key,
      tone: tier.tone,
      label: tier.label,
      count: tier.count,
      sharePct: tier.sharePct,
      segLen: drawLen,
      offset,
    };
  });

  return (
    <section
      aria-label="Toàn cảnh kỳ đánh giá KPI"
      className="ds-dash-card flex min-w-0 flex-col gap-3.5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-base font-bold tracking-tight text-[var(--shell-sidebar-strong)]">Toàn cảnh kỳ đánh giá</h2>
          {!loading && !restricted && hasAnyData ? (
            <p className="mt-0.5 text-xs text-secondary">
              {STATS_NUMBER_FORMATTER.format(Math.round(kpiSummary.totalReviews * barProgress))}{" "}
              hồ sơ
              {kpiSummary.activeCompanyCount > 0
                ? ` · ${kpiSummary.activeCompanyCount} đơn vị`
                : ""}
            </p>
          ) : null}
        </div>

        {!loading && !restricted && orgTotal > 0 ? (
          <div className="flex shrink-0 items-center gap-2">
            <svg aria-hidden="true" className="size-10 -rotate-90 text-[var(--ribbon-green-dot)] max-[390px]:hidden" viewBox="0 0 44 44" fill="none" stroke="currentColor" strokeWidth="4">
              <circle cx="22" cy="22" r="19" opacity=".12" />
              <circle cx="22" cy="22" r="19" pathLength="100" strokeLinecap="round" strokeDasharray="100" strokeDashoffset={100 - orgDonePct * barProgress} />
            </svg>
            <div className="text-right">
              <span className="text-lg font-extrabold leading-none tracking-tight tabular-nums text-[var(--shell-sidebar-strong)]">
                {formatPercent(orgDonePct * barProgress)}
              </span>
              <div className="mt-0.5 text-[11px] font-medium text-secondary">hoàn thành</div>
            </div>
          </div>
        ) : null}
      </div>

      {restricted ? (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-muted px-3 py-2.5 text-xs text-secondary">
          <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Cần quyền thống kê để xem tiến độ và phân bố xếp loại toàn kỳ.</span>
        </div>
      ) : loading ? (
        <div className="flex flex-col gap-2.5" aria-busy="true">
          <Skeleton height={44} radius={3} index={0} />
          <Skeleton height={92} radius={3} index={1} />
        </div>
      ) : !hasAnyData ? (
        <p className="py-2 text-xs text-secondary">
          Chưa có dữ liệu tổng hợp trong kỳ đang chọn.
        </p>
      ) : (
        <>
          {/* Section A: Org-Wide Completion Stacked Progress */}
          {orgTotal > 0 ? (
            <div className="flex flex-col gap-2">
              <div
                className="flex h-[9px] w-full items-stretch gap-[3px] overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--color-border-emphasized)_38%,var(--color-background-muted))] p-[1.5px]"
                role="img"
                aria-label={`Tỷ lệ hoàn thành toàn kỳ ${formatPercent(orgDonePct)}`}
              >
                {orgDoneCount > 0 ? (
                  <span
                    className="block h-full min-w-[4px] rounded-full bg-[var(--ribbon-green-dot)]"
                    style={{ width: `${orgDonePct * barProgress}%` }}
                  />
                ) : null}
                {orgWaitCount > 0 ? (
                  <span
                    className="block h-full min-w-[4px] rounded-full bg-[var(--ribbon-orange-dot)]"
                    style={{ width: `${orgWaitPct * barProgress}%` }}
                  />
                ) : null}
                {orgOtherCount > 0 ? (
                  <span
                    className="block h-full min-w-[4px] rounded-full bg-[var(--ribbon-neutral-dot)]"
                    style={{ width: `${orgOtherPct * barProgress}%` }}
                  />
                ) : null}
              </div>

              <div className="grid grid-cols-3 gap-2 pt-[0.2rem] [&>*+*]:border-l [&>*+*]:border-[color-mix(in_srgb,var(--color-border)_58%,transparent)] [&>*+*]:pl-[0.55rem]">
                <div className="flex min-w-0 flex-col gap-px">
                  <span className="inline-flex items-center gap-[5px] whitespace-nowrap text-[11.5px] font-medium text-secondary">
                    <span className="ds-dash-viz-dot" data-tone="green" aria-hidden="true" />
                    Xong
                  </span>
                  <span className="inline-flex items-baseline gap-1 tabular-nums">
                    <strong className="text-[13px] font-extrabold text-primary">
                      {STATS_NUMBER_FORMATTER.format(Math.round(orgDoneCount * barProgress))}
                    </strong>
                    <span className="text-[11.5px] font-semibold text-secondary">
                      {Math.round(orgDonePct * barProgress)}%
                    </span>
                  </span>
                </div>

                <div className="flex min-w-0 flex-col gap-px">
                  <span className="inline-flex items-center gap-[5px] whitespace-nowrap text-[11.5px] font-medium text-secondary">
                    <span className="ds-dash-viz-dot" data-tone="orange" aria-hidden="true" />
                    Đang duyệt
                  </span>
                  <span className="inline-flex items-baseline gap-1 tabular-nums">
                    <strong className="text-[13px] font-extrabold text-primary">
                      {STATS_NUMBER_FORMATTER.format(Math.round(orgWaitCount * barProgress))}
                    </strong>
                    <span className="text-[11.5px] font-semibold text-secondary">
                      {Math.round(orgWaitPct * barProgress)}%
                    </span>
                  </span>
                </div>

                <div className="flex min-w-0 flex-col gap-px">
                  <span className="inline-flex items-center gap-[5px] whitespace-nowrap text-[11.5px] font-medium text-secondary">
                    <span className="ds-dash-viz-dot" data-tone="neutral" aria-hidden="true" />
                    Nháp / Khác
                  </span>
                  <span className="inline-flex items-baseline gap-1 tabular-nums">
                    <strong className="text-[13px] font-extrabold text-primary">
                      {STATS_NUMBER_FORMATTER.format(Math.round(orgOtherCount * barProgress))}
                    </strong>
                    <span className="text-[11.5px] font-semibold text-secondary">
                      {Math.round(orgOtherPct * barProgress)}%
                    </span>
                  </span>
                </div>
              </div>
            </div>
          ) : null}

          {/* Section B: Score Tier Distribution (Single Donut on the entire Dashboard + Bars) */}
          {tiers.length > 0 && totalCount > 0 ? (
            <div className="flex flex-col gap-[0.7rem] border-t border-[color-mix(in_srgb,var(--color-border)_62%,transparent)] pt-[0.8rem]">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-primary">Phân bố xếp loại KPI</span>
                <span className="tabular-nums text-secondary">
                  Đã chấm{" "}
                  <strong className="text-primary">
                    {STATS_NUMBER_FORMATTER.format(Math.round(rankedCount * barProgress))}/
                    {STATS_NUMBER_FORMATTER.format(totalCount)}
                  </strong>
                </span>
              </div>

              <div className="flex min-w-0 flex-col items-stretch gap-4 min-[641px]:flex-row min-[641px]:items-center">
                <div className="relative h-24 w-24 shrink-0 self-center min-[641px]:self-auto">
                  <svg
                    viewBox="0 0 92 92"
                    className="block h-24 w-24"
                    role="img"
                    aria-label={`Đã xếp loại ${formatPercent(rankedPct)} trong tổng ${totalCount} phiếu`}
                  >
                    <circle
                      cx="46"
                      cy="46"
                      r={DIST_DONUT_R}
                      className="ds-dash-viz-track"
                      strokeWidth="9"
                      fill="none"
                    />
                    {donutSegments.map((seg) => (
                      <circle
                        key={seg.key}
                        cx="46"
                        cy="46"
                        r={DIST_DONUT_R}
                        fill="none"
                        className="ds-dash-viz-seg"
                        data-tone={seg.tone}
                        strokeWidth="9"
                        strokeDasharray={`${seg.segLen} ${DIST_DONUT_CIRC}`}
                        strokeDashoffset={seg.offset}
                        transform="rotate(-90 46 46)"
                      >
                        <title>{`${seg.label}: ${STATS_NUMBER_FORMATTER.format(seg.count)} (${formatPercent(seg.sharePct)})`}</title>
                      </circle>
                    ))}
                  </svg>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center leading-[1.1]">
                    <strong className="text-base font-extrabold tracking-[-0.02em] tabular-nums text-primary">
                      {Math.round(rankedPct * barProgress)}%
                    </strong>
                    <span className="text-[11px] font-semibold text-secondary">đã chấm</span>
                  </div>
                </div>

                <DashboardScoreTierBars key={totalCount} tiers={tiers} progress={barProgress} animateEntrance />
              </div>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
