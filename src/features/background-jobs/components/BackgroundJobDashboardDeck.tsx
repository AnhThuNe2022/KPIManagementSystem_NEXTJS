"use client";

import React, { useMemo, useState } from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  PieChart,
  RotateCcw,
} from "lucide-react";
import { AppButton, TagBadge } from "@/components/ds";
import {
  BackgroundJobStatus,
  type BackgroundJobItem,
  type BackgroundJobStatistics,
  type JobBadgeTone,
} from "../types";
import { formatJobDateTime } from "../utils";
import { JobTypeGlyph } from "./BackgroundJobInspectorPane";

const numberFormat = new Intl.NumberFormat("vi-VN");

interface StatusSlice {
  key: string;
  statusId: string;
  label: string;
  value: number;
  pct: number;
  tone: JobBadgeTone;
  isProcessing?: boolean;
  isAlert?: boolean;
}

export interface BackgroundJobDashboardDeckProps {
  stats: BackgroundJobStatistics | null;
  statsLoading: boolean;
  activeStatus: string;
  onSelectStatus: (statusId: string) => void;
  attentionMode: "failed" | "retry" | "healthy";
  attentionItems: BackgroundJobItem[];
  attentionLoading: boolean;
  attentionError: string | null;
  onOpenJob: (job: BackgroundJobItem) => void;
  onViewAllAttention: (statusId: string) => void;
}

const DONUT_RADIUS = 46;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

export function BackgroundJobDashboardDeck({
  stats,
  statsLoading,
  activeStatus,
  onSelectStatus,
  attentionMode,
  attentionItems,
  attentionLoading,
  attentionError,
  onOpenJob,
  onViewAllAttention,
}: BackgroundJobDashboardDeckProps) {
  const [hoveredStatus, setHoveredStatus] = useState<string | null>(null);

  const slices = useMemo<StatusSlice[]>(() => {
    const total = stats?.total ?? 0;
    const pctOf = (value: number) => (total > 0 ? (value / total) * 100 : 0);

    return [
      {
        key: "success",
        statusId: String(BackgroundJobStatus.Success),
        label: "Thành công",
        value: stats?.success ?? 0,
        pct: pctOf(stats?.success ?? 0),
        tone: "green",
      },
      {
        key: "pending",
        statusId: String(BackgroundJobStatus.Pending),
        label: "Chờ xử lý",
        value: stats?.pending ?? 0,
        pct: pctOf(stats?.pending ?? 0),
        tone: "orange",
      },
      {
        key: "processing",
        statusId: String(BackgroundJobStatus.Processing),
        label: "Đang xử lý",
        value: stats?.processing ?? 0,
        pct: pctOf(stats?.processing ?? 0),
        tone: "blue",
        isProcessing: true,
      },
      {
        key: "retryWaiting",
        statusId: String(BackgroundJobStatus.RetryWaiting),
        label: "Chờ thử lại",
        value: stats?.retryWaiting ?? 0,
        pct: pctOf(stats?.retryWaiting ?? 0),
        tone: "purple",
      },
      {
        key: "failed",
        statusId: String(BackgroundJobStatus.Failed),
        label: "Thất bại",
        value: stats?.failed ?? 0,
        pct: pctOf(stats?.failed ?? 0),
        tone: "red",
        isAlert: (stats?.failed ?? 0) > 0,
      },
      {
        key: "cancelled",
        statusId: String(BackgroundJobStatus.Cancelled),
        label: "Đã hủy",
        value: stats?.cancelled ?? 0,
        pct: pctOf(stats?.cancelled ?? 0),
        tone: "neutral",
      },
    ];
  }, [stats]);

  const donutArcs = useMemo(() => {
    const nonZero = slices.filter((s) => s.value > 0);
    const total = stats?.total ?? 0;
    if (total <= 0 || nonZero.length === 0) return [];

    const gap = nonZero.length > 1 ? 2.4 : 0;
    let offset = 0;

    return nonZero.map((slice) => {
      const rawLength = (slice.value / total) * DONUT_CIRCUMFERENCE;
      const visibleLength = Math.max(rawLength - gap, 2);
      const currentOffset = offset;
      offset += rawLength;
      return {
        ...slice,
        dashArray: `${visibleLength} ${Math.max(DONUT_CIRCUMFERENCE - visibleLength, 0)}`,
        dashOffset: -currentOffset,
      };
    });
  }, [slices, stats?.total]);

  const totalCount = stats?.total ?? 0;
  const attentionTotalCount =
    attentionMode === "failed"
      ? (stats?.failed ?? 0)
      : attentionMode === "retry"
        ? (stats?.retryWaiting ?? 0)
        : 0;
  const attentionTargetStatus =
    attentionMode === "failed"
      ? String(BackgroundJobStatus.Failed)
      : String(BackgroundJobStatus.RetryWaiting);

  return (
    <section
      aria-label="Tổng quan sức khỏe hàng đợi"
      className="grid grid-cols-1 gap-3.5 lg:grid-cols-12"
    >
      {/* Left Card: Pure-Real SVG Donut + 6 Clickable Horizontal Status Bars */}
      <div className="relative flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-[0_8px_24px_-20px_var(--shell-shadow-strong),0_1px_4px_-2px_var(--shell-shadow-soft)] lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <PieChart className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <h2 className="truncate text-sm font-bold text-primary">Phân bố trạng thái</h2>
            <TagBadge tone="neutral" label="Toàn hệ thống" />
          </div>

          {activeStatus !== "" ? (
            <button
              type="button"
              onClick={() => onSelectStatus("")}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-semibold text-secondary transition-colors duration-150 hover:border-[var(--color-border-emphasized)] hover:bg-[var(--color-background-muted)] hover:text-primary"
            >
              <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Hiện tất cả ({numberFormat.format(totalCount)})</span>
            </button>
          ) : (
            <span className="hidden text-xs text-secondary sm:inline">
              Nhấn vào trạng thái để lọc bảng
            </span>
          )}
        </div>

        {statsLoading && !stats ? (
          <div className="flex flex-col items-center gap-5 py-2 sm:flex-row">
            <Skeleton width={132} height={132} index={0} />
            <div className="flex w-full flex-1 flex-col gap-2.5">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} width="100%" height={20} index={idx + 1} />
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-5">
            {/* Pure Real-Count SVG Donut */}
            <div className="relative flex h-[132px] w-[132px] shrink-0 items-center justify-center">
              <svg
                viewBox="0 0 120 120"
                className="h-full w-full -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="60"
                  cy="60"
                  r={DONUT_RADIUS}
                  strokeWidth="12"
                  className="ds-jobs-donut-track"
                />
                {donutArcs.map((arc) => {
                  const isActive = activeStatus === arc.statusId;
                  const isHovered = hoveredStatus === arc.statusId;
                  const isDimmed =
                    (Boolean(activeStatus) && !isActive) ||
                    (Boolean(hoveredStatus) && !isHovered && !isActive);
                  return (
                    <circle
                      key={arc.key}
                      cx="60"
                      cy="60"
                      r={DONUT_RADIUS}
                      strokeWidth={isActive || isHovered ? 14 : 12}
                      strokeLinecap="butt"
                      strokeDasharray={arc.dashArray}
                      strokeDashoffset={arc.dashOffset}
                      data-tone={arc.tone}
                      data-dimmed={isDimmed ? "true" : "false"}
                      data-highlighted={isActive || isHovered ? "true" : "false"}
                      className="ds-jobs-donut-seg"
                      onMouseEnter={() => setHoveredStatus(arc.statusId)}
                      onMouseLeave={() => setHoveredStatus(null)}
                      onClick={() => onSelectStatus(arc.statusId)}
                    >
                      <title>
                        {`${arc.label}: ${numberFormat.format(arc.value)} (${arc.pct.toFixed(1)}%)`}
                      </title>
                    </circle>
                  );
                })}
              </svg>

              <button
                type="button"
                onClick={() => onSelectStatus("")}
                title={
                  activeStatus
                    ? "Nhấn để bỏ lọc trạng thái"
                    : `Tổng ${numberFormat.format(totalCount)} tác vụ trong hệ thống`
                }
                className="absolute inset-4 flex flex-col items-center justify-center rounded-full text-center transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span className="text-2xl font-extrabold leading-none tracking-tight tabular-nums text-primary">
                  {stats ? numberFormat.format(totalCount) : "—"}
                </span>
                <span className="mt-1 text-[11px] font-medium text-secondary">tác vụ</span>
              </button>
            </div>

            {/* 6 Clickable Horizontal Status Bars */}
            <div
              className="flex w-full min-w-0 flex-1 flex-col gap-0.5"
              role="group"
              aria-label="Lọc nhanh theo từng trạng thái"
            >
              {slices.map((slice) => {
                const isActive = activeStatus === slice.statusId;
                const isHovered = hoveredStatus === slice.statusId;
                const isDimmed = Boolean(activeStatus) && !isActive;
                const roundedPct =
                  totalCount > 0 ? Math.round((slice.value / totalCount) * 100) : 0;

                return (
                  <button
                    key={slice.key}
                    type="button"
                    aria-pressed={isActive}
                    data-active={isActive ? "true" : "false"}
                    data-highlighted={isHovered ? "true" : "false"}
                    data-dimmed={isDimmed ? "true" : "false"}
                    data-alert={slice.isAlert ? "true" : "false"}
                    onMouseEnter={() => setHoveredStatus(slice.statusId)}
                    onMouseLeave={() => setHoveredStatus(null)}
                    onClick={() => onSelectStatus(slice.statusId)}
                    className="ds-jobs-bar-row grid w-full cursor-pointer grid-cols-[minmax(96px,114px)_minmax(56px,1fr)_auto] items-center gap-2.5 rounded-[9px] px-2 py-[4.5px] text-left"
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <span
                        className="ds-ops-dot h-2 w-2 shrink-0 rounded-full"
                        data-tone={slice.tone}
                        data-pulsing={slice.isProcessing && slice.value > 0 ? "true" : undefined}
                        aria-hidden="true"
                      />
                      <span className="truncate text-xs font-semibold text-primary">
                        {slice.label}
                      </span>
                    </span>

                    <span
                      className="h-1.5 w-full overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--color-border-emphasized)_32%,var(--color-background-muted))]"
                      aria-hidden="true"
                    >
                      <span
                        className="ds-jobs-bar-fill block h-full rounded-full transition-[width] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                        data-tone={slice.tone}
                        style={{
                          width: slice.value > 0 ? `${Math.max(slice.pct, 3)}%` : "0%",
                        }}
                      />
                    </span>

                    <span className="inline-flex shrink-0 items-baseline justify-end gap-1.5 tabular-nums">
                      <span
                        className={`min-w-[26px] text-right text-xs font-bold ${
                          slice.isAlert ? "text-error" : "text-primary"
                        }`}
                      >
                        {stats ? numberFormat.format(slice.value) : "—"}
                      </span>
                      <span className="w-[34px] text-right text-[11px] font-medium text-secondary">
                        {stats ? `${roundedPct}%` : "—"}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Right Card: Real-Data Attention Feed (Latest Failed / Retry / Calm Healthy State) */}
      <div className="relative flex min-w-0 flex-col gap-2.5 rounded-2xl border border-border bg-card p-4 shadow-[0_8px_24px_-20px_var(--shell-shadow-strong),0_1px_4px_-2px_var(--shell-shadow-soft)] lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {attentionMode === "failed" ? (
              <AlertTriangle className="h-4 w-4 shrink-0 text-error" aria-hidden="true" />
            ) : attentionMode === "retry" ? (
              <RotateCcw className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            )}
            <h2 className="truncate text-sm font-bold text-primary">
              {attentionMode === "failed"
                ? "Lỗi gần nhất"
                : attentionMode === "retry"
                  ? "Đang chờ thử lại"
                  : "Sức khỏe hàng đợi"}
            </h2>
            {attentionMode === "failed" ? (
              <TagBadge tone="red" label={numberFormat.format(attentionTotalCount)} />
            ) : attentionMode === "retry" ? (
              <TagBadge tone="purple" label={numberFormat.format(attentionTotalCount)} />
            ) : (
              <TagBadge tone="green" label="Ổn định" />
            )}
          </div>

          {attentionMode !== "healthy" && attentionTotalCount > 0 ? (
            <AppButton
              label="Xem tất cả"
              variant="ghost"
              size="sm"
              endContent={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => onViewAllAttention(attentionTargetStatus)}
            />
          ) : null}
        </div>

        {statsLoading && !stats ? (
          <div className="flex flex-col gap-2.5 py-1">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="flex flex-col gap-1.5 rounded-lg border border-border p-2.5">
                <Skeleton width="78%" height={14} index={idx * 2} />
                <Skeleton width="55%" height={12} index={idx * 2 + 1} />
              </div>
            ))}
          </div>
        ) : attentionMode === "healthy" ? (
          <div className="ds-jobs-healthy-card flex flex-1 flex-col justify-between gap-3 rounded-[12px] border border-[var(--ribbon-green-border)] p-3.5">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-green-ring bg-green-subtle text-green-vivid">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-primary">
                  Không có tác vụ lỗi hay chờ thử lại
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-secondary">
                  Toàn bộ hàng đợi nền đang vận hành bình thường. Chọn một nhóm bên dưới để lọc nhanh danh sách.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSelectStatus(String(BackgroundJobStatus.Processing))}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-semibold text-secondary transition-colors duration-150 hover:border-[var(--color-border-emphasized)] hover:bg-[var(--color-background-muted)] hover:text-primary"
              >
                <span className="ds-ops-dot h-2 w-2 rounded-full" data-tone="blue" aria-hidden="true" />
                <span>Đang xử lý</span>
                <strong className="tabular-nums text-primary">
                  {numberFormat.format(stats?.processing ?? 0)}
                </strong>
              </button>
              <button
                type="button"
                onClick={() => onSelectStatus(String(BackgroundJobStatus.Pending))}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-semibold text-secondary transition-colors duration-150 hover:border-[var(--color-border-emphasized)] hover:bg-[var(--color-background-muted)] hover:text-primary"
              >
                <span className="ds-ops-dot h-2 w-2 rounded-full" data-tone="orange" aria-hidden="true" />
                <span>Chờ xử lý</span>
                <strong className="tabular-nums text-primary">
                  {numberFormat.format(stats?.pending ?? 0)}
                </strong>
              </button>
              <button
                type="button"
                onClick={() => onSelectStatus(String(BackgroundJobStatus.Success))}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-semibold text-secondary transition-colors duration-150 hover:border-[var(--color-border-emphasized)] hover:bg-[var(--color-background-muted)] hover:text-primary"
              >
                <span className="ds-ops-dot h-2 w-2 rounded-full" data-tone="green" aria-hidden="true" />
                <span>Thành công</span>
                <strong className="tabular-nums text-primary">
                  {numberFormat.format(stats?.success ?? 0)}
                </strong>
              </button>
            </div>
          </div>
        ) : attentionLoading && attentionItems.length === 0 ? (
          <div className="flex flex-col gap-2 py-1">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="flex flex-col gap-1.5 rounded-lg border border-border p-2.5">
                <Skeleton width="80%" height={14} index={idx * 2} />
                <Skeleton width="60%" height={12} index={idx * 2 + 1} />
              </div>
            ))}
          </div>
        ) : attentionError ? (
          <div className="flex flex-1 flex-col items-start justify-center gap-2 rounded-xl border border-border bg-muted/25 p-3.5 text-xs text-secondary">
            <p>{attentionError}</p>
            <AppButton
              label="Lọc danh sách lỗi"
              variant="secondary"
              size="sm"
              onClick={() => onViewAllAttention(attentionTargetStatus)}
            />
          </div>
        ) : attentionItems.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-xl border border-border bg-muted/20 p-4 text-xs text-secondary">
            Chưa có bản ghi chi tiết để hiển thị.
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-between gap-2.5">
            <div className="flex max-h-[164px] flex-col gap-1 overflow-y-auto pr-0.5">
              {attentionItems.map((job) => {
                const tone: JobBadgeTone = attentionMode === "failed" ? "red" : "purple";
                return (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => onOpenJob(job)}
                    className="ds-jobs-feed-item group relative flex w-full cursor-pointer flex-col gap-[3px] rounded-[10px] py-2 pr-2.5 pl-[13px] text-left"
                  >
                    <span
                      className="ds-ops-rail absolute top-2 bottom-2 left-[3px] w-[3px] rounded-full"
                      data-tone={tone}
                      aria-hidden="true"
                    />
                    <div className="flex min-w-0 items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-1.5">
                        <JobTypeGlyph jobType={job.jobType} />
                        <span className="shrink-0 font-mono text-[11.5px] font-bold tabular-nums text-accent">
                          #{job.id}
                        </span>
                        <span
                          className="min-w-0 flex-1 truncate text-xs font-semibold text-primary group-hover:text-accent"
                          title={job.jobName}
                        >
                          {job.jobName || "—"}
                        </span>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] tabular-nums text-secondary">
                        <span>{formatJobDateTime(job.scheduledAt || job.createdAt)}</span>
                        <ChevronRight className="h-3.5 w-3.5 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden="true" />
                      </span>
                    </div>

                    {job.lastError ? (
                      <p
                        className="line-clamp-1 text-xs font-medium text-error"
                        title={job.lastError}
                      >
                        {job.lastError}
                      </p>
                    ) : (
                      <p className="text-xs text-secondary">
                        Đã thử {job.retryCount}/{job.maxRetryCount} lần
                        {job.nextRetryAt ? ` · Thử lại lúc ${formatJobDateTime(job.nextRetryAt)}` : ""}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>

            {stats ? (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-2.5">
                {attentionMode === "failed" && stats.retryWaiting > 0 ? (
                  <button
                    type="button"
                    onClick={() => onSelectStatus(String(BackgroundJobStatus.RetryWaiting))}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-semibold text-secondary transition-colors duration-150 hover:border-[var(--color-border-emphasized)] hover:bg-[var(--color-background-muted)] hover:text-primary"
                  >
                    <span className="ds-ops-dot h-2 w-2 rounded-full" data-tone="purple" aria-hidden="true" />
                    <span>Chờ thử lại</span>
                    <strong className="tabular-nums text-primary">
                      {numberFormat.format(stats.retryWaiting)}
                    </strong>
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => onSelectStatus(String(BackgroundJobStatus.Processing))}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-semibold text-secondary transition-colors duration-150 hover:border-[var(--color-border-emphasized)] hover:bg-[var(--color-background-muted)] hover:text-primary"
                >
                  <span
                    className="ds-ops-dot h-2 w-2 rounded-full"
                    data-tone="blue"
                    data-pulsing={stats.processing > 0 ? "true" : undefined}
                    aria-hidden="true"
                  />
                  <span>Đang xử lý</span>
                  <strong className="tabular-nums text-primary">
                    {numberFormat.format(stats.processing)}
                  </strong>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectStatus(String(BackgroundJobStatus.Pending))}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-semibold text-secondary transition-colors duration-150 hover:border-[var(--color-border-emphasized)] hover:bg-[var(--color-background-muted)] hover:text-primary"
                >
                  <span className="ds-ops-dot h-2 w-2 rounded-full" data-tone="orange" aria-hidden="true" />
                  <span>Chờ xử lý</span>
                  <strong className="tabular-nums text-primary">
                    {numberFormat.format(stats.pending)}
                  </strong>
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}
