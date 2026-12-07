"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  Eye,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import {
  AppButton,
  AppDateInput,
  AppIconButton,
  AppSelect,
  AppTextInput,
  DataTable,
  FilterBar,
  HeaderStatusPill,
  PageFrame,
  PageHeader,
  TagBadge,
  pixel,
  proportional,
  type ActiveFilterChip,
  type HeaderStatusTone,
  type SelectOption,
  type TableColumn,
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
} from "../types";
import { formatJobDateTime, jobStatusInfo, jobTypeLabel } from "../utils";
import { BackgroundJobDashboardDeck } from "./BackgroundJobDashboardDeck";
import { BackgroundJobDetailDialog } from "./BackgroundJobDetailDialog";
import { JobTypeGlyph } from "./BackgroundJobInspectorPane";

interface AppliedFilters {
  keyword: string;
  status: string;
  jobType: string;
  fromDate: string;
  toDate: string;
}

interface DialogState {
  source: "list" | "feed";
  jobId: number;
}

const EMPTY_FILTERS: AppliedFilters = {
  keyword: "",
  status: "",
  jobType: "",
  fromDate: "",
  toDate: "",
};

const STATUS_SELECT_OPTIONS: SelectOption[] = JOB_STATUS_OPTIONS.map((item) => ({
  value: item.id,
  label: item.name,
}));

const TYPE_SELECT_OPTIONS: SelectOption[] = JOB_TYPE_OPTIONS.map((item) => ({
  value: item.id,
  label: item.name,
}));

function formatClock(date: Date | null): string {
  if (!date) return "—";
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

export function BackgroundJobMonitor() {
  const [deckOpen, setDeckOpen] = useState(true);
  const [stats, setStats] = useState<BackgroundJobStatistics | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);

  const [attentionItems, setAttentionItems] = useState<BackgroundJobItem[]>([]);
  const [attentionLoading, setAttentionLoading] = useState(false);
  const [attentionError, setAttentionError] = useState<string | null>(null);

  const [draft, setDraft] = useState<AppliedFilters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<AppliedFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [revision, setRevision] = useState(0);

  const [result, setResult] = useState<PagedResult<BackgroundJobItem> | null>(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [isUnauthorized, setIsUnauthorized] = useState(false);

  const [dialogState, setDialogState] = useState<DialogState | null>(null);
  const [lastViewedJobId, setLastViewedJobId] = useState<number | null>(null);

  // 1. Fetch global queue statistics (all-time real counts)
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

  const attentionMode: "failed" | "retry" | "healthy" = useMemo(() => {
    if ((stats?.failed ?? 0) > 0) return "failed";
    if ((stats?.retryWaiting ?? 0) > 0) return "retry";
    return "healthy";
  }, [stats?.failed, stats?.retryWaiting]);

  // 2. Conditionally fetch Top 5 real Failed (or RetryWaiting) jobs ONLY when count > 0
  useEffect(() => {
    if (!stats || attentionMode === "healthy") {
      setAttentionItems([]);
      setAttentionError(null);
      setAttentionLoading(false);
      return;
    }

    const ctrl = new AbortController();
    const targetStatus =
      attentionMode === "failed"
        ? String(BackgroundJobStatus.Failed)
        : String(BackgroundJobStatus.RetryWaiting);

    setAttentionLoading(true);
    setAttentionError(null);

    backgroundJobsApi
      .getList({ page: 1, pageSize: 5, status: targetStatus }, ctrl.signal)
      .then((data) => {
        if (!ctrl.signal.aborted) setAttentionItems(data.items);
      })
      .catch((cause: unknown) => {
        if (isAbortError(cause) || ctrl.signal.aborted) return;
        setAttentionItems([]);
        setAttentionError(getErrorMessage(cause, "Không tải được danh sách lỗi gần nhất."));
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setAttentionLoading(false);
      });

    return () => ctrl.abort();
  }, [attentionMode, revision, stats]);

  // 3. Fetch paginated main job list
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

  const isFilterDirty =
    draft.keyword.trim() !== applied.keyword ||
    draft.fromDate !== applied.fromDate ||
    draft.toDate !== applied.toDate;

  const hasFilters =
    Object.values(draft).some((v) => v.trim() !== "") ||
    Object.values(applied).some((v) => v !== "");

  const dateActiveCount = Number(Boolean(draft.fromDate)) + Number(Boolean(draft.toDate));

  const handleApply = useCallback(() => {
    setPage(1);
    setApplied({ ...draft, keyword: draft.keyword.trim() });
  }, [draft]);

  const handleReset = useCallback(() => {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setPage(1);
  }, []);

  const handleQuickStatus = useCallback((statusId: string) => {
    setApplied((prev) => {
      const nextStatus = statusId === "" ? "" : prev.status === statusId ? "" : statusId;
      setDraft((d) => ({ ...d, status: nextStatus }));
      return { ...prev, status: nextStatus };
    });
    setPage(1);
  }, []);

  const handleViewAllAttention = useCallback((statusId: string) => {
    const nextFilters: AppliedFilters = { ...EMPTY_FILTERS, status: statusId };
    setDraft(nextFilters);
    setApplied(nextFilters);
    setPage(1);
  }, []);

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

  const openJobFromList = useCallback((job: BackgroundJobItem) => {
    setDialogState({ source: "list", jobId: job.id });
    setLastViewedJobId(job.id);
  }, []);

  const openJobFromFeed = useCallback((job: BackgroundJobItem) => {
    setDialogState({ source: "feed", jobId: job.id });
    setLastViewedJobId(job.id);
  }, []);

  const dialogList = useMemo(() => {
    if (!dialogState) return [];
    return dialogState.source === "feed" ? attentionItems : items;
  }, [attentionItems, dialogState, items]);

  const dialogIndex = useMemo(() => {
    if (!dialogState) return -1;
    return dialogList.findIndex((item) => item.id === dialogState.jobId);
  }, [dialogList, dialogState]);

  const activeDialogJob = dialogIndex >= 0 ? dialogList[dialogIndex] : null;

  const handleDialogPrev = useCallback(() => {
    if (!dialogState || dialogIndex <= 0) return;
    const prevJob = dialogList[dialogIndex - 1];
    setDialogState({ source: dialogState.source, jobId: prevJob.id });
    setLastViewedJobId(prevJob.id);
  }, [dialogIndex, dialogList, dialogState]);

  const handleDialogNext = useCallback(() => {
    if (!dialogState || dialogIndex < 0 || dialogIndex >= dialogList.length - 1) return;
    const nextJob = dialogList[dialogIndex + 1];
    setDialogState({ source: dialogState.source, jobId: nextJob.id });
    setLastViewedJobId(nextJob.id);
  }, [dialogIndex, dialogList, dialogState]);

  const columns = useMemo<TableColumn<BackgroundJobItem>[]>(
    () => [
      {
        key: "job",
        header: "Tác vụ",
        width: proportional(2.6, { minWidth: 250 }),
        renderCell: (row) => {
          const isLastViewed = lastViewedJobId === row.id;
          return (
            <button
              type="button"
              onClick={() => openJobFromList(row)}
              className="group flex w-full min-w-0 flex-col gap-0.5 rounded-lg py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <div className="flex min-w-0 items-center gap-1.5">
                {isLastViewed ? (
                  <span
                    className="h-3.5 w-1 shrink-0 rounded-full bg-accent"
                    title="Tác vụ vừa xem"
                    aria-hidden="true"
                  />
                ) : null}
                <JobTypeGlyph jobType={row.jobType} />
                <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-accent">
                  #{row.id}
                </span>
                <span
                  className={`min-w-0 flex-1 truncate text-sm font-semibold group-hover:text-accent ${
                    isLastViewed ? "text-accent" : "text-primary"
                  }`}
                  title={row.jobName}
                >
                  {row.jobName || "—"}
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
        },
      },
      {
        key: "jobType",
        header: "Loại tác vụ",
        width: pixel(144),
        renderCell: (row) => (
          <span
            className="block truncate whitespace-nowrap text-xs font-medium text-secondary"
            title={jobTypeLabel(row.jobType)}
          >
            {jobTypeLabel(row.jobType)}
          </span>
        ),
      },
      {
        key: "status",
        header: "Trạng thái",
        width: pixel(142),
        renderCell: (row) => {
          const info = jobStatusInfo(row.status);
          const isProcessing = row.status === BackgroundJobStatus.Processing;
          return (
            <span className="inline-flex max-w-full items-center gap-1.5">
              {isProcessing ? (
                <span
                  className="ds-ops-dot h-2 w-2 shrink-0 rounded-full"
                  data-tone="blue"
                  data-pulsing="true"
                  aria-hidden="true"
                />
              ) : null}
              <TagBadge tone={info.badgeVariant} label={info.label} />
            </span>
          );
        },
      },
      {
        key: "retryCount",
        header: "Thử lại",
        headerIcon: false,
        align: "center",
        width: pixel(84),
        renderCell: (row) => (
          <span
            className={`font-mono text-xs font-semibold tabular-nums ${
              row.retryCount > 0 ? "text-warning" : "text-secondary"
            }`}
            title={`Đã thử ${row.retryCount}/${row.maxRetryCount} lần`}
          >
            {row.retryCount} / {row.maxRetryCount}
          </span>
        ),
      },
      {
        key: "timing",
        header: "Thời gian",
        width: pixel(206),
        renderCell: (row) => {
          const scheduledText = formatJobDateTime(row.scheduledAt);
          const hasRetry = Boolean(row.nextRetryAt);
          const secondaryText = hasRetry
            ? formatJobDateTime(row.nextRetryAt)
            : formatJobDateTime(row.createdAt);

          return (
            <div className="flex min-w-0 flex-col gap-0.5 text-xs tabular-nums">
              <span
                className="inline-flex items-center gap-1.5 whitespace-nowrap font-medium text-primary"
                title={`Lịch chạy: ${scheduledText}`}
              >
                <Clock className="h-3 w-3 shrink-0 text-secondary" aria-hidden="true" />
                <span>{scheduledText}</span>
              </span>
              <span
                className={`inline-flex items-center gap-1.5 whitespace-nowrap ${
                  hasRetry ? "font-medium text-warning" : "text-secondary"
                }`}
                title={
                  hasRetry
                    ? `Chạy lại tiếp: ${secondaryText}`
                    : `Ngày tạo: ${secondaryText}`
                }
              >
                {hasRetry ? (
                  <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                ) : (
                  <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                <span>{secondaryText}</span>
              </span>
            </div>
          );
        },
      },
      {
        key: "actions",
        header: "Xem",
        headerIcon: false,
        align: "end",
        width: pixel(78),
        renderCell: (row) => (
          <AppIconButton
            label={`Xem chi tiết Job #${row.id}`}
            variant="secondary"
            size="sm"
            icon={<Eye className="h-4 w-4" />}
            onClick={() => openJobFromList(row)}
          />
        ),
      },
    ],
    [lastViewedJobId, openJobFromList],
  );

  const queueStatus = useMemo<{
    label: string;
    tone: HeaderStatusTone;
    pulsing?: boolean;
  } | null>(() => {
    if (!stats) return null;
    if (stats.processing > 0) {
      return {
        label: `Đang chạy ${stats.processing.toLocaleString("vi-VN")} tác vụ`,
        tone: "blue",
        pulsing: true,
      };
    }
    if (stats.failed > 0) {
      return {
        label: `${stats.failed.toLocaleString("vi-VN")} tác vụ lỗi cần kiểm tra`,
        tone: "red",
      };
    }
    if (stats.retryWaiting > 0) {
      return {
        label: `${stats.retryWaiting.toLocaleString("vi-VN")} tác vụ chờ thử lại`,
        tone: "orange",
      };
    }
    return {
      label: "Hàng đợi ổn định",
      tone: "green",
    };
  }, [stats]);

  return (
    <PageFrame>
      <PageHeader
        artwork="admin"
        contextDomain="QUẢN TRỊ HỆ THỐNG · GIÁM SÁT HÀNG ĐỢI"
        icon={<Cpu className="h-5 w-5" />}
        title="Background Job Monitor"
        description="Giám sát sức khỏe hàng đợi, tra cứu nguyên nhân lỗi và kiểm tra email hệ thống."
        extra={
          queueStatus ? (
            <HeaderStatusPill
              label={queueStatus.label}
              tone={queueStatus.tone}
              pulsing={queueStatus.pulsing}
            />
          ) : undefined
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {lastUpdatedAt ? (
              <span className="hidden text-xs tabular-nums text-secondary sm:inline">
                Cập nhật lúc {formatClock(lastUpdatedAt)}
              </span>
            ) : null}
            <AppButton
              label={deckOpen ? "Thu gọn" : "Mở tổng quan"}
              variant="secondary"
              size="sm"
              icon={
                deckOpen ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )
              }
              onClick={() => setDeckOpen((v) => !v)}
            />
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

      {/* Collapsible Executive Queue Dashboard Deck + Unified Filter Bar */}
      <div className="flex flex-col">
        <div className="ds-collapsible" data-open={deckOpen ? "true" : "false"}>
          <div className="ds-collapsible-inner">
            <div className="pb-3">
              <BackgroundJobDashboardDeck
                stats={stats}
                statsLoading={statsLoading}
                activeStatus={applied.status}
                onSelectStatus={handleQuickStatus}
                attentionMode={attentionMode}
                attentionItems={attentionItems}
                attentionLoading={attentionLoading}
                attentionError={attentionError}
                onOpenJob={openJobFromFeed}
                onViewAllAttention={handleViewAllAttention}
              />
            </div>
          </div>
        </div>

        {/* Unified Compact Filter Bar */}
        <FilterBar
          applyLabel="Tìm"
          isDirty={isFilterDirty}
          onApply={handleApply}
          onReset={hasFilters ? handleReset : undefined}
          advancedActiveCount={dateActiveCount}
          chips={activeChips}
          primaryControls={
            <>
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
                />
              </div>

              <div className="w-full sm:w-[178px]">
                <AppSelect
                  label="Trạng thái"
                  isLabelHidden
                  size="sm"
                  value={draft.status}
                  onChange={(status) => {
                    setDraft((p) => ({ ...p, status }));
                    setApplied((p) => ({ ...p, status }));
                    setPage(1);
                  }}
                  options={STATUS_SELECT_OPTIONS}
                  placeholder="Tất cả trạng thái"
                  hasSearch={false}
                />
              </div>

              <div className="w-full sm:w-[198px]">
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
            </>
          }
          advancedControls={
            <>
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
            </>
          }
        />
      </div>

      {/* Full-Width 6-Column DataTable */}
      <DataTable
        data={items}
        columns={columns}
        idKey="id"
        density="balanced"
        isLoading={listLoading && items.length === 0}
        error={listError}
        isUnauthorized={isUnauthorized}
        loginNextPath="/admin/background-jobs"
        onRetry={() => setRevision((v) => v + 1)}
        emptyTitle="Chưa có Background Job phù hợp"
        emptyDescription="Không tìm thấy tác vụ nào khớp với điều kiện lọc hiện tại."
        emptyActions={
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
        pagination={
          total > 0
            ? {
                page,
                pageSize,
                totalItems: total,
                pageSizeOptions: [10, 15, 25, 50],
                onPageChange: setPage,
                onPageSizeChange: (nextSize) => {
                  setPageSize(nextSize);
                  setPage(1);
                },
                itemLabel: "job",
              }
            : undefined
        }
      />

      {/* Detail Popup with Prev/Next Navigation & Keyboard Support */}
      <BackgroundJobDetailDialog
        job={activeDialogJob}
        onClose={() => setDialogState(null)}
        currentIndex={dialogIndex}
        totalInList={dialogList.length}
        hasPrev={dialogIndex > 0}
        hasNext={dialogIndex >= 0 && dialogIndex < dialogList.length - 1}
        onPrev={handleDialogPrev}
        onNext={handleDialogNext}
      />
    </PageFrame>
  );
}
