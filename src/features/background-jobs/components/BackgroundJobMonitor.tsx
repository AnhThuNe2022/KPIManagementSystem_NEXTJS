"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Kbd } from "@astryxdesign/core/Kbd";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Layers,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  XCircle,
} from "lucide-react";
import {
  ActiveFilterChips,
  AppButton,
  AppDateInput,
  AppEmptyState,
  AppPagination,
  AppSelect,
  AppTextInput,
  InlineErrorBanner,
  PageFrame,
  PageHeader,
  TagBadge,
  type ActiveFilterChip,
  type SelectOption,
} from "@/components/ds";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";
import type { PagedResult } from "@/server/api/types";
import { backgroundJobsApi } from "../services/backgroundJobsApi";
import {
  BackgroundJobStatus,
  JOB_STATUS_OPTIONS,
  JOB_TYPE_OPTIONS,
  type BackgroundJobItem,
  type BackgroundJobStatistics,
  type JobBadgeTone,
} from "../types";
import { formatJobDateTime, jobStatusInfo, jobTypeLabel } from "../utils";
import { BackgroundJobDetailDialog } from "./BackgroundJobDetailDialog";
import { BackgroundJobInspectorPane, JobTypeGlyph } from "./BackgroundJobInspectorPane";

interface AppliedFilters {
  keyword: string;
  status: string;
  jobType: string;
  fromDate: string;
  toDate: string;
}

const EMPTY_FILTERS: AppliedFilters = {
  keyword: "",
  status: "",
  jobType: "",
  fromDate: "",
  toDate: "",
};

const numberFormat = new Intl.NumberFormat("vi-VN");

const TYPE_SELECT_OPTIONS: SelectOption[] = JOB_TYPE_OPTIONS.map((item) => ({
  value: item.id,
  label: item.name,
}));

const STATUS_OPTION_BY_ID = Object.fromEntries(
  JOB_STATUS_OPTIONS.map((item) => [item.id, item]),
);

function formatClock(date: Date | null): string {
  if (!date) return "—";
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

export function BackgroundJobMonitor() {
  const [isSplitView, setIsSplitView] = useState(true);
  const [stats, setStats] = useState<BackgroundJobStatistics | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);

  const [draft, setDraft] = useState<AppliedFilters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<AppliedFilters>(EMPTY_FILTERS);
  const [dateFilterOpen, setDateFilterOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [revision, setRevision] = useState(0);

  const [result, setResult] = useState<PagedResult<BackgroundJobItem> | null>(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  const [mobileDialogJob, setMobileDialogJob] = useState<BackgroundJobItem | null>(null);
  const workbenchRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = workbenchRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const sync = () => setIsSplitView(el.clientWidth >= 960);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    setStatsLoading(true);
    setStatsError(null);
    backgroundJobsApi
      .getStatistics(ctrl.signal)
      .then((data) => {
        if (!ctrl.signal.aborted) {
          setStats(data);
          setLastUpdatedAt(new Date());
        }
      })
      .catch((cause: unknown) => {
        if (isAbortError(cause) || ctrl.signal.aborted) return;
        setStats(null);
        setStatsError(getErrorMessage(cause, "Không tải được thống kê Background Jobs."));
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setStatsLoading(false);
      });
    return () => ctrl.abort();
  }, [revision]);

  useEffect(() => {
    const ctrl = new AbortController();
    let redirecting = false;
    setListLoading(true);
    setListError(null);
    setIsUnauthorized(false);

    backgroundJobsApi
      .getList(
        {
          page,
          pageSize,
          status: applied.status || undefined,
          jobType: applied.jobType || undefined,
          keyword: applied.keyword || undefined,
          fromDate: applied.fromDate || undefined,
          toDate: applied.toDate || undefined,
        },
        ctrl.signal,
      )
      .then((data) => {
        if (ctrl.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(data.total / pageSize));
        if (page > lastPage && data.total > 0) {
          redirecting = true;
          setPage(lastPage);
          return;
        }
        setResult(data);
        setLastUpdatedAt(new Date());
      })
      .catch((cause: unknown) => {
        if (isAbortError(cause) || ctrl.signal.aborted) return;
        setResult(null);
        setIsUnauthorized(cause instanceof ApiRequestError && cause.status === 401);
        if (cause instanceof ApiRequestError && cause.status === 403) {
          setListError("Bạn chưa có quyền xem màn hình Background Jobs.");
          return;
        }
        setListError(getErrorMessage(cause, "Không tải được danh sách Background Jobs."));
      })
      .finally(() => {
        if (!ctrl.signal.aborted && !redirecting) setListLoading(false);
      });

    return () => ctrl.abort();
  }, [applied, page, pageSize, revision]);

  const items = useMemo(() => result?.items ?? [], [result]);
  const total = result?.total ?? 0;
  const refreshing = statsLoading || listLoading;

  // Keep selectedJobId aligned with loaded page items (preferring failed/first item on fresh load)
  useEffect(() => {
    if (items.length === 0) {
      setSelectedJobId(null);
      return;
    }
    setSelectedJobId((prev) => {
      if (prev != null && items.some((item) => item.id === prev)) return prev;
      return items[0].id;
    });
  }, [items]);

  const selectedIndex = useMemo(
    () => (selectedJobId == null ? -1 : items.findIndex((item) => item.id === selectedJobId)),
    [items, selectedJobId],
  );
  const selectedJob = selectedIndex >= 0 ? items[selectedIndex] : (items[0] ?? null);

  const handleSelectPrev = useCallback(() => {
    if (selectedIndex > 0) setSelectedJobId(items[selectedIndex - 1].id);
  }, [items, selectedIndex]);

  const handleSelectNext = useCallback(() => {
    if (selectedIndex >= 0 && selectedIndex < items.length - 1) {
      setSelectedJobId(items[selectedIndex + 1].id);
    }
  }, [items, selectedIndex]);

  // Keyboard J / K / ArrowDown / ArrowUp quick stream navigation (ignored while typing)
  useEffect(() => {
    if (!isSplitView || items.length < 2) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable ||
          target.closest("[role='dialog']"))
      ) {
        return;
      }
      if (e.key === "j" || e.key === "J" || e.key === "ArrowDown") {
        e.preventDefault();
        handleSelectNext();
      } else if (e.key === "k" || e.key === "K" || e.key === "ArrowUp") {
        e.preventDefault();
        handleSelectPrev();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSelectNext, handleSelectPrev, isSplitView, items.length]);

  const isFilterDirty =
    draft.keyword.trim() !== applied.keyword ||
    draft.jobType !== applied.jobType ||
    draft.fromDate !== applied.fromDate ||
    draft.toDate !== applied.toDate;

  const hasFilters =
    Object.values(draft).some((v) => v.trim() !== "") ||
    Object.values(applied).some((v) => v !== "");

  const dateActiveCount = Number(Boolean(draft.fromDate)) + Number(Boolean(draft.toDate));

  const handleApply = () => {
    setPage(1);
    setApplied({ ...draft, keyword: draft.keyword.trim() });
  };

  const handleReset = () => {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setPage(1);
  };

  const handleQuickStatus = (statusId: string) => {
    const nextStatus = applied.status === statusId ? "" : statusId;
    setDraft((prev) => ({ ...prev, status: nextStatus }));
    setApplied((prev) => ({ ...prev, status: nextStatus }));
    setPage(1);
  };

  const clearFilterField = useCallback((key: keyof AppliedFilters) => {
    setDraft((p) => ({ ...p, [key]: "" }));
    setApplied((p) => ({ ...p, [key]: "" }));
    setPage(1);
  }, []);

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (applied.keyword) {
      chips.push({
        key: "keyword",
        label: `Từ khóa: "${applied.keyword}"`,
        onRemove: () => clearFilterField("keyword"),
      });
    }
    if (applied.status) {
      const info = jobStatusInfo(Number(applied.status));
      chips.push({
        key: "status",
        label: `Trạng thái: ${info.label}`,
        onRemove: () => clearFilterField("status"),
      });
    }
    if (applied.jobType) {
      chips.push({
        key: "jobType",
        label: `Loại: ${jobTypeLabel(applied.jobType)}`,
        onRemove: () => clearFilterField("jobType"),
      });
    }
    if (applied.fromDate) {
      chips.push({
        key: "fromDate",
        label: `Từ ngày: ${applied.fromDate}`,
        onRemove: () => clearFilterField("fromDate"),
      });
    }
    if (applied.toDate) {
      chips.push({
        key: "toDate",
        label: `Đến ngày: ${applied.toDate}`,
        onRemove: () => clearFilterField("toDate"),
      });
    }
    return chips;
  }, [applied, clearFilterField]);

  const showCancelledPill =
    (stats?.cancelled ?? 0) > 0 ||
    (!stats && !statsLoading) ||
    applied.status === String(BackgroundJobStatus.Cancelled);

  const statPills = useMemo(() => {
    const makePill = (
      key: string,
      status: number,
      value: number,
      tone: JobBadgeTone,
      icon: React.ReactNode,
      alert = false,
    ) => {
      const statusId = String(status);
      const option = STATUS_OPTION_BY_ID[statusId];
      return {
        key,
        label: option?.name ?? jobStatusInfo(status).label,
        value,
        statusId,
        tone,
        icon,
        alert,
      };
    };

    const list = [
      {
        key: "total",
        label: "Tất cả",
        value: stats?.total ?? 0,
        statusId: "",
        tone: "blue" as JobBadgeTone,
        icon: <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
        alert: false,
      },
      makePill(
        "failed",
        BackgroundJobStatus.Failed,
        stats?.failed ?? 0,
        "red",
        <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
        (stats?.failed ?? 0) > 0,
      ),
      makePill(
        "retryWaiting",
        BackgroundJobStatus.RetryWaiting,
        stats?.retryWaiting ?? 0,
        "purple",
        <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
      ),
      makePill(
        "processing",
        BackgroundJobStatus.Processing,
        stats?.processing ?? 0,
        "blue",
        <Loader2
          className={`h-3.5 w-3.5 shrink-0 ${(stats?.processing ?? 0) > 0 ? "animate-spin" : ""}`}
          aria-hidden="true"
        />,
      ),
      makePill(
        "pending",
        BackgroundJobStatus.Pending,
        stats?.pending ?? 0,
        "orange",
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
      ),
      makePill(
        "success",
        BackgroundJobStatus.Success,
        stats?.success ?? 0,
        "green",
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
      ),
    ];

    if (showCancelledPill) {
      list.push(
        makePill(
          "cancelled",
          BackgroundJobStatus.Cancelled,
          stats?.cancelled ?? 0,
          "neutral",
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
        ),
      );
    }
    return list;
  }, [showCancelledPill, stats]);

  const healthSegments = useMemo(() => {
    if (!stats || stats.total <= 0) return [];
    const raw = [
      { key: "success", statusId: String(BackgroundJobStatus.Success), label: "Thành công", value: stats.success, tone: "green" as JobBadgeTone },
      { key: "processing", statusId: String(BackgroundJobStatus.Processing), label: "Đang xử lý", value: stats.processing, tone: "blue" as JobBadgeTone },
      { key: "pending", statusId: String(BackgroundJobStatus.Pending), label: "Chờ xử lý", value: stats.pending, tone: "orange" as JobBadgeTone },
      { key: "retryWaiting", statusId: String(BackgroundJobStatus.RetryWaiting), label: "Chờ thử lại", value: stats.retryWaiting, tone: "purple" as JobBadgeTone },
      { key: "failed", statusId: String(BackgroundJobStatus.Failed), label: "Thất bại", value: stats.failed, tone: "red" as JobBadgeTone },
      { key: "cancelled", statusId: String(BackgroundJobStatus.Cancelled), label: "Đã hủy", value: stats.cancelled, tone: "neutral" as JobBadgeTone },
    ];
    return raw
      .filter((s) => s.value > 0)
      .map((s) => ({ ...s, pct: (s.value / stats.total) * 100 }));
  }, [stats]);

  const successRate = useMemo(() => {
    if (!stats) return null;
    const finished = stats.success + stats.failed;
    if (finished === 0) return null;
    return Math.round((stats.success / finished) * 1000) / 10;
  }, [stats]);

  const handleRowClick = (job: BackgroundJobItem) => {
    setSelectedJobId(job.id);
    if (!isSplitView) {
      setMobileDialogJob(job);
    }
  };

  return (
    <PageFrame>
      <PageHeader
        artwork="admin"
        icon={<Cpu className="h-5 w-5" />}
        title="Background Job Monitor"
        description="Giám sát sức khỏe hàng đợi, tra cứu nguyên nhân lỗi và soi nội dung email hệ thống."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {lastUpdatedAt ? (
              <span className="hidden text-xs tabular-nums text-secondary sm:inline">
                Cập nhật lúc {formatClock(lastUpdatedAt)}
              </span>
            ) : null}
            <AppButton
              label="Làm mới"
              variant="secondary"
              size="sm"
              icon={<RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />}
              isDisabled={refreshing}
              onClick={() => setRevision((v) => v + 1)}
            />
          </div>
        }
      />

      {statsError && !listError ? (
        <Banner
          status="warning"
          title="Không tải được thống kê"
          description={statsError}
          endContent={
            <AppButton
              label="Thử lại"
              variant="secondary"
              size="sm"
              onClick={() => setRevision((v) => v + 1)}
            />
          }
        />
      ) : null}

      {/* Top Queue Health Strip + Inline Filter Controls */}
      <section className="ds-ops-health flex flex-col gap-3 p-3.5" aria-label="Sức khỏe hàng đợi và bộ lọc">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lọc nhanh theo trạng thái">
            {statPills.map((pill) => {
              const active =
                pill.statusId === "" ? applied.status === "" : applied.status === pill.statusId;
              return (
                <button
                  key={pill.key}
                  type="button"
                  aria-pressed={active}
                  data-active={active ? "true" : "false"}
                  data-alert={pill.alert ? "true" : "false"}
                  onClick={() => handleQuickStatus(pill.statusId)}
                  className="ds-ops-pill"
                >
                  {pill.statusId !== "" ? (
                    <span className="ds-ops-dot h-2 w-2 rounded-full" data-tone={pill.tone} aria-hidden="true" />
                  ) : (
                    pill.icon
                  )}
                  <span className="whitespace-nowrap">{pill.label}</span>
                  <span className="rounded-full bg-muted/90 px-1.5 py-0.5 text-[11px] font-bold leading-none tabular-nums text-primary">
                    {stats ? numberFormat.format(pill.value) : "—"}
                  </span>
                </button>
              );
            })}
          </div>

          {successRate !== null ? (
            <div className="flex shrink-0 items-center gap-2 text-xs tabular-nums">
              <span className="text-secondary">Tỷ lệ thành công</span>
              <TagBadge
                tone={successRate >= 90 ? "green" : successRate >= 70 ? "orange" : "red"}
                label={`${successRate.toFixed(1)}%`}
              />
            </div>
          ) : null}
        </div>

        {/* Segmented Queue Health Distribution Bar */}
        {healthSegments.length > 0 ? (
          <div className="ds-ops-health-bar" role="group" aria-label="Phân bố trạng thái hàng đợi">
            {healthSegments.map((seg) => {
              const dimmed = Boolean(applied.status) && applied.status !== seg.statusId;
              return (
                <button
                  key={seg.key}
                  type="button"
                  className="ds-ops-health-seg"
                  data-tone={seg.tone}
                  data-dimmed={dimmed ? "true" : "false"}
                  style={{ width: `${seg.pct}%` }}
                  title={`${seg.label}: ${numberFormat.format(seg.value)} (${seg.pct.toFixed(1)}%) — Nhấn để lọc`}
                  aria-label={`Lọc ${seg.label}: ${seg.value} tác vụ`}
                  onClick={() => handleQuickStatus(seg.statusId)}
                />
              );
            })}
          </div>
        ) : null}

        {/* Compact Single-Row Filter Bar (no duplicate Status dropdown) */}
        <div className="flex flex-wrap items-end gap-2 border-t border-border pt-2.5">
          <div className="w-full min-w-[200px] flex-1">
            <AppTextInput
              label="Tìm kiếm tác vụ"
              isLabelHidden
              size="sm"
              value={draft.keyword}
              onChange={(keyword) => setDraft((p) => ({ ...p, keyword }))}
              placeholder="Tìm tên Job, #ID hoặc nội dung lỗi…"
              startIcon="search"
              hasClear
              onEnter={handleApply}
            />
          </div>

          <div className="w-full sm:w-[192px]">
            <AppSelect
              label="Loại tác vụ"
              isLabelHidden
              size="sm"
              value={draft.jobType}
              onChange={(jobType) => {
                setDraft((p) => ({ ...p, jobType }));
                setApplied((p) => ({ ...p, jobType }));
                setPage(1);
              }}
              options={TYPE_SELECT_OPTIONS}
              placeholder="Tất cả loại tác vụ"
              hasSearch={false}
            />
          </div>

          <AppButton
            label={dateActiveCount > 0 ? `Ngày (${dateActiveCount})` : "Khoảng ngày"}
            variant={dateFilterOpen || dateActiveCount > 0 ? "primary" : "secondary"}
            size="sm"
            icon={<SlidersHorizontal className="h-3.5 w-3.5" />}
            onClick={() => setDateFilterOpen((v) => !v)}
          />

          <AppButton
            label="Tìm"
            variant={isFilterDirty ? "primary" : "secondary"}
            size="sm"
            icon={<Search className="h-3.5 w-3.5" />}
            onClick={handleApply}
          />

          {hasFilters ? (
            <AppButton
              label="Xóa lọc"
              variant="ghost"
              size="sm"
              icon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={handleReset}
            />
          ) : null}
        </div>

        {dateFilterOpen ? (
          <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-border bg-muted/25 p-3 sm:grid-cols-2 lg:max-w-[480px] ds-fade-in">
            <AppDateInput
              label="Từ ngày"
              value={draft.fromDate}
              max={draft.toDate || undefined}
              onChange={(fromDate) => setDraft((p) => ({ ...p, fromDate }))}
            />
            <AppDateInput
              label="Đến ngày"
              value={draft.toDate}
              min={draft.fromDate || undefined}
              onChange={(toDate) => setDraft((p) => ({ ...p, toDate }))}
            />
          </div>
        ) : null}

        {activeChips.length > 0 ? <ActiveFilterChips chips={activeChips} /> : null}
      </section>

      {/* Main 2-Column Ops Workbench: Left Log Stream + Right Live Inspector */}
      <div ref={workbenchRef} className="@container/jobs flex min-w-0 flex-col gap-3">
        {listError ? (
          <InlineErrorBanner
            message={listError}
            isUnauthorized={isUnauthorized}
            loginNextPath="/admin/background-jobs"
            onRetry={() => setRevision((v) => v + 1)}
          />
        ) : listLoading && items.length === 0 ? (
          <div className="grid grid-cols-1 gap-3.5 @[960px]/jobs:grid-cols-[minmax(336px,36%)_minmax(0,1fr)] @[1320px]/jobs:grid-cols-[410px_minmax(0,1fr)]">
            <div className="ds-ops-panel overflow-hidden">
              <div className="flex items-center justify-between border-b border-border bg-muted/25 px-3.5 py-2.5">
                <Skeleton width={120} height={16} index={0} />
                <Skeleton width={64} height={18} index={1} />
              </div>
              <div className="divide-y divide-border">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="flex flex-col gap-1.5 px-4 py-3">
                    <Skeleton width="76%" height={15} index={idx * 2} />
                    <Skeleton width="52%" height={12} index={idx * 2 + 1} />
                  </div>
                ))}
              </div>
            </div>
            <div className="ds-ops-panel hidden p-5 @[960px]/jobs:flex @[960px]/jobs:flex-col @[960px]/jobs:gap-4">
              <Skeleton width="45%" height={20} index={0} />
              <Skeleton width="100%" height={56} index={1} />
              <Skeleton width="100%" height={220} index={2} />
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="ds-ops-panel p-6">
            <AppEmptyState
              title="Chưa có Background Job phù hợp"
              description="Không tìm thấy tác vụ nào khớp với điều kiện lọc hiện tại."
              actions={
                hasFilters ? (
                  <AppButton
                    label="Xóa bộ lọc"
                    variant="secondary"
                    size="sm"
                    icon={<RotateCcw className="h-4 w-4" />}
                    onClick={handleReset}
                  />
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-3.5 @[960px]/jobs:grid-cols-[minmax(336px,36%)_minmax(0,1fr)] @[1320px]/jobs:grid-cols-[410px_minmax(0,1fr)]">
            {/* Left Column: Compact Scannable Job Log Stream */}
            <section
              aria-label="Luồng tác vụ chạy nền"
              className="ds-ops-panel flex min-w-0 flex-col overflow-hidden @[960px]/jobs:h-[min(calc(100dvh-258px),720px)] @[960px]/jobs:min-h-[450px]"
            >
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-muted/25 px-3.5 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-xs font-bold text-primary">Luồng tác vụ</span>
                  <TagBadge tone="neutral" label={`${numberFormat.format(total)} job`} />
                </div>
                <div className="hidden items-center gap-1 text-[11px] text-secondary @[960px]/jobs:inline-flex">
                  <Kbd keys="J" />
                  <Kbd keys="K" />
                </div>
              </div>

              <div className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
                {items.map((row) => {
                  const info = jobStatusInfo(row.status);
                  const isSelected = selectedJob?.id === row.id;
                  return (
                    <button
                      key={row.id}
                      type="button"
                      data-selected={isSelected ? "true" : "false"}
                      aria-current={isSelected ? "true" : undefined}
                      onClick={() => handleRowClick(row)}
                      className="ds-ops-row"
                    >
                      <span
                        className="ds-ops-row-rail ds-ops-rail"
                        data-tone={info.badgeVariant}
                        aria-hidden="true"
                      />

                      <div className="flex min-w-0 items-center gap-1.5">
                        <JobTypeGlyph jobType={row.jobType} />
                        <span className="shrink-0 font-mono text-[11.5px] font-bold tabular-nums text-accent">
                          #{row.id}
                        </span>
                        <span
                          className="min-w-0 flex-1 truncate text-sm font-semibold text-primary"
                          title={row.jobName}
                        >
                          {row.jobName || "—"}
                        </span>
                        {row.retryCount > 0 ? (
                          <span
                            className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-warning"
                            title={`Đã thử ${row.retryCount}/${row.maxRetryCount} lần`}
                          >
                            {row.retryCount}/{row.maxRetryCount}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex min-w-0 items-center justify-between gap-2 text-xs text-secondary">
                        <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                          <span
                            className="ds-ops-dot h-2 w-2 shrink-0 rounded-full"
                            data-tone={info.badgeVariant}
                            aria-hidden="true"
                          />
                          <span className="font-medium text-primary">{info.label}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{jobTypeLabel(row.jobType)}</span>
                        </span>
                        <span className="shrink-0 whitespace-nowrap text-[11.5px] tabular-nums">
                          {formatJobDateTime(row.scheduledAt || row.createdAt)}
                        </span>
                      </div>

                      {row.lastError ? (
                        <p
                          className="line-clamp-1 text-xs font-medium text-error"
                          title={row.lastError}
                        >
                          {row.lastError}
                        </p>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Right Column: Always-Open Live Inspector on Desktop */}
            <div className="hidden min-w-0 @[960px]/jobs:block">
              <BackgroundJobInspectorPane
                job={selectedJob}
                currentIndex={selectedIndex}
                totalInList={items.length}
                hasPrev={selectedIndex > 0}
                hasNext={selectedIndex >= 0 && selectedIndex < items.length - 1}
                onPrev={handleSelectPrev}
                onNext={handleSelectNext}
              />
            </div>
          </div>
        )}

        {!listError && total > 0 ? (
          <AppPagination
            page={page}
            pageSize={pageSize}
            totalItems={total}
            pageSizeOptions={[10, 15, 25, 50]}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
            itemLabel="job"
          />
        ) : null}
      </div>

      {/* Responsive fallback dialog on narrow screens (<960px container) */}
      <BackgroundJobDetailDialog
        job={isSplitView ? null : mobileDialogJob}
        onClose={() => setMobileDialogJob(null)}
      />
    </PageFrame>
  );
}
