"use client";

import React, { useId, useMemo, useState } from "react";
import Link from "next/link";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import {
  AlertTriangle,
  ArrowRight,
  FilePenLine,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { TagBadge } from "@/components/ds/DomainBadges";
import {
  formatEvaluationStatusLabel,
  isEditableEvaluationStatus,
  resolveEvaluationStatusGroup,
} from "@/design-system/registries";
import type { LeaderboardAnalytics } from "@/features/statistics/types";
import { formatPercent, formatScoreFixed } from "@/features/statistics/utils/formatters";
import { useAnimatedProgress } from "../hooks/useCountUp";
import type {
  DashboardActionItem,
  DashboardActionKind,
  DashboardLeaderboardEntry,
  DashboardPersonalScoreHistory,
  DashboardPersonalSummary,
} from "../types";

interface DashboardPersonalCardProps {
  loading: boolean;
  historyLoading: boolean;
  periodName: string;
  mySummary: DashboardPersonalSummary;
  myScoreHistory: DashboardPersonalScoreHistory;
  myTopEntry: DashboardLeaderboardEntry | null;
  leaderboardEntries: DashboardLeaderboardEntry[];
  leaderboardAnalytics: LeaderboardAnalytics;
  actionItems: DashboardActionItem[];
  errorMessage?: string;
  spatial?: boolean;
}

function renderDockActionIcon(kind: DashboardActionKind) {
  switch (kind) {
    case "rejected":
      return <AlertTriangle className="h-3.5 w-3.5" />;
    case "draft":
      return <FilePenLine className="h-3.5 w-3.5" />;
    case "manager_pending":
      return <UserCheck className="h-3.5 w-3.5" />;
    case "hr_pending":
      return <ShieldCheck className="h-3.5 w-3.5" />;
  }
}

interface TrendPoint {
  label: string;
  shortLabel: string;
  value: number;
  highlight?: boolean;
}

const PLOT_W = 200;
const PLOT_H = 44;
const PAD_X = 18;
const PAD_TOP = 6;
const PAD_BOTTOM = 6;

function buildSmoothCurvePath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length < 2) return "";
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i += 1) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function CompactLabeledTrendChart({
  points,
  loading,
  progress,
}: {
  points: TrendPoint[];
  loading: boolean;
  progress: number;
}) {
  const uid = useId().replace(/:/g, "");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const geometry = useMemo(() => {
    if (points.length < 2) return null;
    const values = points.map((p) => p.value);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const spread = rawMax - rawMin;
    const pad = Math.max(8, spread * 0.25);
    const minVal = Math.max(0, rawMin - pad);
    const maxVal = Math.min(105, rawMax + pad * 0.65);
    const span = Math.max(1, maxVal - minVal);

    const innerW = PLOT_W - PAD_X * 2;
    const innerH = PLOT_H - PAD_TOP - PAD_BOTTOM;

    const coords = points.map((point, idx) => {
      const fraction = idx / (points.length - 1);
      const x = PAD_X + fraction * innerW;
      const y = PAD_TOP + innerH - ((point.value - minVal) / span) * innerH;
      return {
        x,
        y: Math.max(PAD_TOP, Math.min(PAD_TOP + innerH, y)),
        leftPct: (x / PLOT_W) * 100,
        topPct: (y / PLOT_H) * 100,
        threshold: idx === 0 ? 0.04 : Math.min(0.98, fraction),
        point,
      };
    });

    const linePath = buildSmoothCurvePath(coords);
    const first = coords[0];
    const last = coords[coords.length - 1];
    const areaPath = `${linePath} L ${last.x.toFixed(1)} ${PLOT_H} L ${first.x.toFixed(1)} ${PLOT_H} Z`;

    return { coords, linePath, areaPath };
  }, [points]);

  if (loading) {
    return (
      <div className="flex min-w-0 flex-col pt-4" aria-busy="true">
        <Skeleton height={64} radius={3} index={0} />
      </div>
    );
  }

  if (!geometry) return null;

  const strokeGradId = `dash-trend-stroke-${uid}`;
  const areaGradId = `dash-trend-area-${uid}`;
  const lastIdx = geometry.coords.length - 1;
  const clampedProgress = Math.min(1, Math.max(0, progress));
  const areaClipRight = `${((1 - clampedProgress) * 100).toFixed(2)}%`;

  return (
    <div
      className="flex min-w-0 flex-col pt-4"
      role="img"
      aria-label="Biểu đồ đường điểm KPI"
      onMouseLeave={() => setHoveredIdx(null)}
    >
      {/* Plot area: stroke-dashoffset & area clip locked frame-by-frame to live score progress */}
      <div className="relative h-[44px] w-full">
        <svg
          viewBox={`0 0 ${PLOT_W} ${PLOT_H}`}
          className="block h-full w-full overflow-visible"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={strokeGradId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--color-accent)" />
              <stop offset="55%" stopColor="var(--ribbon-blue-dot)" />
              <stop offset="100%" stopColor="var(--ribbon-green-dot)" />
            </linearGradient>
            <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ribbon-green-dot)" stopOpacity="0.24" />
              <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0" />
            </linearGradient>
          </defs>

          <path
            d={geometry.areaPath}
            fill={`url(#${areaGradId})`}
            style={{ clipPath: `inset(0 ${areaClipRight} 0 0)` }}
          />
          <path
            d={geometry.linePath}
            fill="none"
            stroke={`url(#${strokeGradId})`}
            strokeWidth="2.2"
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - clampedProgress}
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {/* Each checkpoint fires a crisp ripple + pop the exact moment the line reaches it */}
        {geometry.coords.map((item, idx) => {
          const isEnd = item.point.highlight || idx === lastIdx;
          const isHovered = hoveredIdx === idx;
          const reached = clampedProgress >= item.threshold;
          return (
            <div
              key={`${item.point.shortLabel}-${idx}`}
              className="ds-dash-trend-node ds-dash-trend-checkpoint"
              data-end={isEnd ? "true" : undefined}
              data-hovered={isHovered ? "true" : undefined}
              data-reached={reached ? "true" : "false"}
              style={{
                left: `${item.leftPct}%`,
                top: `${item.topPct}%`,
              }}
              title={`${item.point.label}: ${formatScoreFixed(item.point.value)}`}
              onMouseEnter={() => setHoveredIdx(idx)}
            >
              <span className="ds-dash-trend-val">{item.point.value.toFixed(1)}</span>
              <span className="ds-dash-trend-dot" />
              {reached ? <span className="ds-dash-trend-ripple" aria-hidden="true" /> : null}
            </div>
          );
        })}
      </div>

      {/* Crisp bottom x-axis labels reveal as each checkpoint is reached */}
      <div className="relative mt-1 h-4" aria-hidden="true">
        {geometry.coords.map((item, idx) => {
          const reached = clampedProgress >= item.threshold;
          return (
            <span
              key={`${item.point.shortLabel}-lbl-${idx}`}
              className="ds-dash-trend-lbl ds-dash-trend-lbl-sync"
              data-end={item.point.highlight || idx === lastIdx ? "true" : undefined}
              data-reached={reached ? "true" : "false"}
              style={{ left: `${item.leftPct}%` }}
            >
              {item.point.shortLabel}
            </span>
          );
        })}
      </div>
    </div>
  );
}

const PERSONAL_STACKED_TONE_CLASSES: Record<"green" | "orange" | "red", string> = {
  green: "bg-[var(--ribbon-green-dot)]",
  orange: "bg-[var(--ribbon-orange-dot)]",
  red: "bg-[var(--ribbon-red-dot)]",
};

export function DashboardPersonalCard({
  loading,
  historyLoading,
  periodName,
  mySummary,
  myScoreHistory,
  myTopEntry,
  leaderboardEntries,
  leaderboardAnalytics,
  actionItems,
  errorMessage,
  spatial = false,
}: DashboardPersonalCardProps) {
  const hasCurrentPeriodScore = Boolean(myTopEntry && myTopEntry.totalScore > 0);
  const displayScore = hasCurrentPeriodScore
    ? myTopEntry!.totalScore
    : myScoreHistory.latestScore;

  const latestHistoryPoint =
    myScoreHistory.points.length > 0
      ? myScoreHistory.points[myScoreHistory.points.length - 1]
      : null;

  const deltaVsAvg =
    displayScore !== null && leaderboardAnalytics.avgScore > 0
      ? displayScore - leaderboardAnalytics.avgScore
      : null;

  const statusGroup = mySummary.latest
    ? resolveEvaluationStatusGroup(mySummary.latest.status)
    : "draft";
  const pillTone: "green" | "orange" | "red" | "blue" =
    statusGroup === "done"
      ? "green"
      : statusGroup === "waiting"
        ? "orange"
        : statusGroup === "rejected"
          ? "red"
          : "blue";

  const pillLabel = useMemo(() => {
    if (hasCurrentPeriodScore && myTopEntry) return `Hạng #${myTopEntry.rank}`;
    if (latestHistoryPoint) return `Kỳ ${latestHistoryPoint.shortLabel}`;
    if (mySummary.latest) {
      return (
        mySummary.latest.displayStatus?.trim() ||
        formatEvaluationStatusLabel(mySummary.latest.status)
      );
    }
    if (periodName) return periodName.length > 22 ? `${periodName.slice(0, 21)}…` : periodName;
    return "KPI cá nhân";
  }, [hasCurrentPeriodScore, latestHistoryPoint, mySummary.latest, myTopEntry, periodName]);

  // Build 4 crisp real-data points for the compact labeled line chart
  const trendPoints = useMemo<TrendPoint[]>(() => {
    if (myScoreHistory.points.length >= 2) {
      return myScoreHistory.points.slice(-4).map((p, idx, arr) => ({
        label: p.label,
        shortLabel: p.shortLabel,
        value: p.score,
        highlight: idx === arr.length - 1,
      }));
    }

    const positiveScores = leaderboardEntries
      .filter((e) => e.totalScore > 0)
      .map((e) => e.totalScore)
      .sort((a, b) => a - b);

    if (displayScore !== null && positiveScores.length >= 2) {
      const minPos = positiveScores[0];
      const avg = leaderboardAnalytics.avgScore;
      const top3 = positiveScores.length >= 3 ? positiveScores[positiveScores.length - 3] : positiveScores[0];
      const pts: TrendPoint[] = [
        { label: "Mức nền BXH", shortLabel: "Thấp", value: minPos },
        { label: "Trung bình Top 10", shortLabel: "TB", value: avg },
      ];
      if (Math.abs(top3 - minPos) > 1 && Math.abs(top3 - displayScore) > 1) {
        pts.push({ label: "Top 3 BXH", shortLabel: "Top 3", value: top3 });
      }
      pts.push({
        label: latestHistoryPoint ? `Bạn (${latestHistoryPoint.label})` : "Điểm của bạn",
        shortLabel: "Bạn",
        value: displayScore,
        highlight: true,
      });
      return pts.slice(-4);
    }

    if (positiveScores.length >= 2) {
      return positiveScores.slice(-4).map((val, idx, arr) => ({
        label: `Mốc ${idx + 1}`,
        shortLabel: `#${arr.length - idx}`,
        value: val,
        highlight: idx === arr.length - 1,
      }));
    }

    const pct = Math.round(mySummary.completionPct);
    return [
      { label: "Khởi tạo", shortLabel: "Tạo", value: 0 },
      { label: "Đang xử lý", shortLabel: "Duyệt", value: Math.round(pct * 0.6) },
      { label: "Hoàn thành", shortLabel: "Xong", value: pct, highlight: true },
    ];
  }, [
    displayScore,
    latestHistoryPoint,
    leaderboardAnalytics.avgScore,
    leaderboardEntries,
    myScoreHistory.points,
    mySummary.completionPct,
  ]);

  const latestHref = mySummary.latest
    ? isEditableEvaluationStatus(mySummary.latest.status) && mySummary.latest.evalPeriodTemplateId
      ? `/kpievaluation/${mySummary.latest.evalPeriodTemplateId}`
      : `/evaluationDetail/${mySummary.latest.id}`
    : "/my/evaluation";

  const chartSignature = trendPoints.map((p) => `${p.shortLabel}:${p.value.toFixed(1)}`).join("|");
  const syncProgress = useAnimatedProgress({
    active: !loading && !historyLoading && !errorMessage,
    durationMs: 760,
    delayMs: 70,
    replayKey: `${periodName}:${displayScore ?? "none"}:${chartSignature}`,
  });

  const animatedScore = displayScore !== null ? displayScore * syncProgress : null;
  const animatedDelta = deltaVsAvg !== null ? deltaVsAvg * syncProgress : null;
  const animatedDone = Math.round(mySummary.doneCount * syncProgress);
  const animatedCompletionPct = mySummary.completionPct * syncProgress;

  const myNeedFix = mySummary.draftCount + mySummary.rejectedCount;
  const myStatusTotal = mySummary.doneCount + mySummary.waitingCount + myNeedFix;
  const myDenom = Math.max(1, myStatusTotal);
  const myStatusSegments = [
    {
      key: "done",
      label: "Hoàn thành",
      tone: "green" as const,
      count: mySummary.doneCount,
      pct: (mySummary.doneCount / myDenom) * 100,
      href: "/my/evaluation?status=done",
    },
    {
      key: "waiting",
      label: "Đang duyệt",
      tone: "orange" as const,
      count: mySummary.waitingCount,
      pct: (mySummary.waitingCount / myDenom) * 100,
      href: "/my/evaluation?status=waiting",
    },
    {
      key: "other",
      label: "Cần sửa / Nháp",
      tone: "red" as const,
      count: myNeedFix,
      pct: (myNeedFix / myDenom) * 100,
      href: "/my/evaluation?status=other",
    },
  ];

  const renderActionDock = (fullRow: boolean) => (
    <nav
      aria-label="Việc cần xử lý nhanh"
      className={`inline-flex w-fit max-w-full flex-wrap items-center gap-[5px] rounded-[10px] border border-border bg-[color-mix(in_srgb,var(--color-background-muted)_72%,var(--color-background-surface))] p-[3px] ${
        fullRow ? "col-span-full mt-[0.15rem]" : "mt-2"
      }`}
    >
      {actionItems.map((item, idx) => (
        <Link
          key={item.id}
          href={item.href}
          className="ds-dash-dock-item"
          data-tone={item.tone}
          style={{ animationDelay: `${120 + idx * 55}ms` }}
          aria-label={`${item.title} — ${item.subtitle} (${item.ctaLabel})`}
        >
          <span className="relative inline-flex h-[18px] w-[18px] items-center justify-center" aria-hidden="true">
            {renderDockActionIcon(item.kind)}
            {item.kind === "rejected" ? (
              <span
                className="absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-[var(--dock-dot)] shadow-[0_0_0_1.5px_var(--color-background-surface)]"
                aria-hidden="true"
              />
            ) : null}
          </span>
          <span className="text-xs font-extrabold leading-none tabular-nums">{item.count}</span>

          <span className="ds-dash-dock-tooltip" role="tooltip">
            <span className="flex items-center gap-1.5">
              <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-[var(--dock-dot)]" aria-hidden="true" />
              <span className="whitespace-nowrap text-xs font-bold leading-[1.25] text-primary">
                {item.title}
              </span>
            </span>
            <span className="truncate text-xs leading-[1.3] text-secondary">{item.subtitle}</span>
            <span className="mt-[3px] inline-flex items-center gap-1 text-xs font-bold text-[var(--dock-ink)]">
              <span>{item.ctaLabel}</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </span>
          </span>
        </Link>
      ))}
    </nav>
  );

  return (
    <section
      aria-label="Hồ sơ KPI của tôi"
      className={
        spatial
          ? "ds-d2-glass relative z-[4] flex min-w-0 flex-col gap-3 overflow-visible px-4 py-[0.9rem]"
          : "ds-dash-card ds-dash-profile flex min-w-0 flex-col gap-4 overflow-visible"
      }
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5">
          <h2 className={spatial ? "truncate text-[0.9375rem] font-extrabold tracking-[-0.01em] text-primary" : "text-base font-bold tracking-tight text-[var(--shell-sidebar-strong)]"}>Hồ sơ KPI của tôi</h2>
          {!loading ? (
            <div className="flex min-w-0 max-w-full [&>span]:h-auto [&>span]:whitespace-normal [&>span]:py-0.5">
              <TagBadge label={pillLabel} tone={pillTone} />
            </div>
          ) : null}
        </div>
        <Link
          href={latestHref}
          className="group inline-flex shrink-0 items-center gap-[3px] whitespace-nowrap text-xs font-bold text-accent no-underline transition-opacity duration-150"
        >
          <span>Chi tiết</span>
          <ArrowRight
            className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-[3px]"
            aria-hidden="true"
          />
        </Link>
      </div>

      {loading ? (
        <div className="flex flex-col gap-2.5" aria-busy="true">
          <Skeleton height={64} radius={3} index={0} />
          <Skeleton height={34} radius={3} index={1} />
        </div>
      ) : errorMessage ? (
        <p className="text-xs text-secondary">{errorMessage}</p>
      ) : (
        /* Side-by-side: score & delta (left) + crisp labeled trend line (right) */
        <div
          className={`ds-dash-card-body-enter grid items-center ${
            spatial
              ? "grid-cols-[minmax(0,0.9fr)_minmax(134px,1.1fr)] gap-[0.55rem]"
              : "grid-cols-[minmax(0,0.92fr)_minmax(144px,1.15fr)] gap-3 max-[360px]:grid-cols-1"
          }`}
        >
          <div className="min-w-0 flex flex-col justify-center">
            <div className="flex items-baseline gap-1">
              <span
                className={`font-extrabold leading-[1.05] tracking-[-0.03em] tabular-nums ${
                  spatial ? "text-[1.55rem] text-primary" : "text-[clamp(1.875rem,2.4vw,2.5rem)] text-[var(--shell-sidebar-strong)]"
                }`}
              >
                {animatedScore !== null
                  ? formatScoreFixed(animatedScore)
                  : `${animatedDone}/${mySummary.total}`}
              </span>
              {animatedScore !== null ? (
                <span className="text-xs font-semibold text-secondary">/ 100</span>
              ) : null}
            </div>

            {animatedDelta !== null ? (
              <div
                className={`mt-[0.3rem] text-xs font-semibold tabular-nums ${
                  deltaVsAvg !== null && deltaVsAvg >= 0
                    ? "text-[var(--ribbon-green-ink)]"
                    : "text-secondary"
                }`}
              >
                {animatedDelta >= 0 ? "+" : ""}
                {animatedDelta.toFixed(1)} so với TB Top 10
              </div>
            ) : (
              <div className="mt-1 text-xs font-medium text-secondary">
                Hoàn thành {formatPercent(animatedCompletionPct)}
              </div>
            )}

            {/* Mini horizontal action dock (inline when <= 2 items so it never collides with chart) */}
            {actionItems.length > 0 && actionItems.length <= 2 ? renderActionDock(false) : null}
          </div>

          <CompactLabeledTrendChart
            points={trendPoints}
            loading={historyLoading}
            progress={syncProgress}
          />

          {/* When >= 3 action items, drop cleanly onto its own row below score + chart */}
          {actionItems.length >= 3 ? renderActionDock(true) : null}
        </div>
      )}

      {/* Personal evaluation status strip (clickable filter shortcuts to /my-evaluation) */}
      {!loading && !errorMessage && myStatusTotal > 0 ? (
        <div className="flex flex-col gap-[0.45rem] border-t border-[color-mix(in_srgb,var(--color-border)_60%,transparent)] pt-[0.6rem]">
          <div
            className="flex h-[7px] w-full items-stretch gap-[3px] overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--color-border-emphasized)_38%,var(--color-background-muted))] p-px"
            role="img"
            aria-label={`Tổng ${mySummary.total} hồ sơ cá nhân: ${mySummary.doneCount} hoàn thành, ${mySummary.waitingCount} đang duyệt, ${myNeedFix} cần sửa hoặc nháp`}
          >
            {myStatusSegments.map((seg) =>
              seg.count > 0 ? (
                <span
                  key={seg.key}
                  className={`block h-full min-w-[4px] rounded-full ${PERSONAL_STACKED_TONE_CLASSES[seg.tone]}`}
                  style={{ width: `${seg.pct * syncProgress}%` }}
                />
              ) : null,
            )}
          </div>
          <div className="grid grid-cols-3 gap-[0.3rem]">
            {myStatusSegments.map((seg) => (
              <Link
                key={seg.key}
                href={seg.href}
                className={`inline-flex items-center justify-center gap-1 rounded-[7px] text-xs font-medium text-secondary no-underline transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--color-background-muted)_80%,transparent)] hover:text-primary ${
                  spatial ? "px-[3px] py-[2.5px]" : "px-[5px] py-[3px]"
                }`}
              >
                <span className="ds-dash-viz-dot" data-tone={seg.tone} aria-hidden="true" />
                <span className={spatial ? "truncate" : "text-center text-balance"}>{seg.label}</span>
                <strong className="font-extrabold tabular-nums text-primary">
                  {Math.round(seg.count * syncProgress)}
                </strong>
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
