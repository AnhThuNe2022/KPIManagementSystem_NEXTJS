"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import {
  Activity,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cpu,
  FileSpreadsheet,
  Layers,
  Loader2,
  Mail,
  RefreshCw,
  RotateCcw,
  Tag,
  XCircle,
} from "lucide-react";
import {
  AppButton,
  AppDateInput,
  AppIconButton,
  AppSelect,
  AppTextInput,
  DataTable,
  FilterBar,
  PageFrame,
  PageHeader,
  TagBadge,
  pixel,
  proportional,
  type ActiveFilterChip,
  type MetricCardItem,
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
  type JobBadgeTone,
} from "../types";
import { formatJobDateTime, jobStatusInfo, jobTypeLabel } from "../utils";
import { BackgroundJobDetailDialog } from "./BackgroundJobDetailDialog";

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

const STATUS_SELECT_OPTIONS: SelectOption[] = JOB_STATUS_OPTIONS.map((item) => ({
  value: item.id,
  label: item.name,
}));

const TYPE_SELECT_OPTIONS: SelectOption[] = JOB_TYPE_OPTIONS.map((item) => ({
  value: item.id,
  label: item.name,
}));

const STATUS_OPTION_BY_ID = Object.fromEntries(
  JOB_STATUS_OPTIONS.map((item) => [item.id, item]),
);

type MetricTone = NonNullable<MetricCardItem["tone"]>;

function toMetricTone(badgeVariant: JobBadgeTone): MetricTone {
  // .ds-metric-card defines 5 gradient tones (blue/green/orange/red/neutral); RetryWaiting ("purple") maps to "orange".
  return badgeVariant === "purple" ? "orange" : badgeVariant;
}

function JobTypeIcon({ jobType }: { jobType: string }) {
  switch (jobType) {
    case "SendEmail":
      return <Mail className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />;
    case "SendNotification":
      return <Bell className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />;
    case "SyncData":
      return <RefreshCw className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />;
    case "GenerateReport":
      return <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />;
    default:
      return <Tag className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden="true" />;
  }
}

export function BackgroundJobMonitor() {
  const [isMobile, setIsMobile] = useState(false);
  const [stats, setStats] = useState<BackgroundJobStatistics | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  const [draft, setDraft] = useState<AppliedFilters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<AppliedFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [revision, setRevision] = useState(0);

  const [result, setResult] = useState<PagedResult<BackgroundJobItem> | null>(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [selectedJob, setSelectedJob] = useState<BackgroundJobItem | null>(null);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    setStatsLoading(true);
    setStatsError(null);
    backgroundJobsApi
      .getStatistics(ctrl.signal)
      .then((data) => {
        if (!ctrl.signal.aborted) setStats(data);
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
    draft.status !== applied.status ||
    draft.jobType !== applied.jobType ||
    draft.fromDate !== applied.fromDate ||
    draft.toDate !== applied.toDate;

  const hasFilters =
    Object.values(draft).some((v) => v.trim() !== "") ||
    Object.values(applied).some((v) => v !== "");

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

  const statTiles = useMemo(() => {
    const statusTile = (
      key: string,
      status: number,
      value: number,
      icon: React.ReactNode,
    ) => {
      const statusId = String(status);
      const option = STATUS_OPTION_BY_ID[statusId];
      return {
        key,
        label: option?.name ?? jobStatusInfo(status).label,
        value,
        tone: toMetricTone(option?.badgeVariant ?? "neutral"),
        statusId,
        icon,
      };
    };

    return [
      {
        key: "total",
        label: "Tổng số Job",
        value: stats?.total ?? 0,
        tone: "neutral" as MetricTone,
        statusId: "",
        icon: <Layers className="h-4 w-4" aria-hidden="true" />,
      },
      statusTile(
        "pending",
        BackgroundJobStatus.Pending,
        stats?.pending ?? 0,
        <Clock className="h-4 w-4" aria-hidden="true" />,
      ),
      statusTile(
        "processing",
        BackgroundJobStatus.Processing,
        stats?.processing ?? 0,
        <Loader2 className="h-4 w-4" aria-hidden="true" />,
      ),
      statusTile(
        "success",
        BackgroundJobStatus.Success,
        stats?.success ?? 0,
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />,
      ),
      statusTile(
        "failed",
        BackgroundJobStatus.Failed,
        stats?.failed ?? 0,
        <XCircle className="h-4 w-4" aria-hidden="true" />,
      ),
      statusTile(
        "retryWaiting",
        BackgroundJobStatus.RetryWaiting,
        stats?.retryWaiting ?? 0,
        <RotateCcw className="h-4 w-4" aria-hidden="true" />,
      ),
    ];
  }, [stats]);

  const columns = useMemo<TableColumn<BackgroundJobItem>[]>(
    () => [
      {
        key: "jobName",
        header: "Tác vụ (Job)",
        headerIcon: <Cpu className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />,
        width: proportional(1.6, { minWidth: 240 }),
        renderCell: (row) => (
          <button
            type="button"
            className="group flex max-w-full flex-col items-start gap-1 text-left"
            onClick={() => setSelectedJob(row)}
          >
            <div className="flex max-w-full items-center gap-2">
              <span className="shrink-0 rounded-md border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-accent">
                #{row.id}
              </span>
              <span
                className="truncate text-sm font-semibold text-primary group-hover:text-accent"
                title={row.jobName}
              >
                {row.jobName || "—"}
              </span>
            </div>
            {row.lastError ? (
              <span className="line-clamp-1 text-xs text-error" title={row.lastError}>
                {row.lastError}
              </span>
            ) : null}
          </button>
        ),
      },
      {
        key: "jobType",
        header: "Loại Job",
        headerIcon: <Tag className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />,
        width: pixel(165),
        renderCell: (row) => (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-primary">
            <JobTypeIcon jobType={row.jobType} />
            <span>{jobTypeLabel(row.jobType)}</span>
          </span>
        ),
      },
      {
        key: "status",
        header: "Trạng thái",
        headerIcon: <Activity className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />,
        width: pixel(140),
        renderCell: (row) => {
          const info = jobStatusInfo(row.status);
          return <TagBadge tone={info.badgeVariant} label={info.label} />;
        },
      },
      {
        key: "retryCount",
        header: "Lần thử",
        headerIcon: <RotateCcw className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />,
        align: "center",
        width: pixel(115),
        renderCell: (row) => (
          <span
            className={`text-sm font-medium tabular-nums ${
              row.retryCount > 0 ? "font-semibold text-warning" : "text-primary"
            }`}
          >
            {row.retryCount} / {row.maxRetryCount}
          </span>
        ),
      },
      {
        key: "scheduledAt",
        header: "Lịch chạy",
        headerIcon: <Clock className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />,
        width: pixel(210),
        renderCell: (row) => (
          <div className="flex flex-col gap-0.5 tabular-nums">
            <span className="text-xs font-medium text-primary">
              {formatJobDateTime(row.scheduledAt)}
            </span>
            {row.nextRetryAt ? (
              <span className="text-xs font-medium text-warning">
                Thử lại: {formatJobDateTime(row.nextRetryAt)}
              </span>
            ) : null}
          </div>
        ),
      },
      {
        key: "createdAt",
        header: "Ngày tạo",
        headerIcon: <Calendar className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />,
        width: pixel(170),
        renderCell: (row) => (
          <span className="text-xs tabular-nums text-secondary">
            {formatJobDateTime(row.createdAt)}
          </span>
        ),
      },
      {
        key: "actions",
        header: "",
        headerIcon: false,
        align: "end",
        width: pixel(52),
        renderCell: (row) => (
          <AppIconButton
            label={`Xem chi tiết Job #${row.id}`}
            icon={<ChevronRight className="h-4 w-4" />}
            onClick={() => setSelectedJob(row)}
          />
        ),
      },
    ],
    [],
  );

  const listHeaderSlot = (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 shadow-sm">
      <div className="flex items-center gap-2.5">
        <span className="text-sm font-semibold text-primary">Danh sách Background Jobs</span>
        <TagBadge
          tone="neutral"
          label={result ? `${numberFormat.format(total)} Jobs` : "…"}
        />
      </div>
      <span className="text-xs text-secondary">Nhấn vào một dòng để xem payload và lịch sử thử</span>
    </div>
  );

  return (
    <PageFrame>
      <PageHeader
        artwork="admin"
        icon={<Cpu className="h-5 w-5" />}
        eyebrow="Quản trị · Giám sát tác vụ nền"
        title="Background Job Monitor"
        description="Theo dõi trạng thái, tiến độ xử lý và lịch sử thực thi các tác vụ chạy nền."
        badge={
          stats ? (
            <TagBadge tone="blue" label={`${numberFormat.format(stats.total)} Jobs`} />
          ) : undefined
        }
        actions={
          <AppButton
            label="Làm mới"
            variant="secondary"
            icon={<RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />}
            isDisabled={refreshing}
            onClick={() => setRevision((v) => v + 1)}
          />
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

      {/* Interactive Statistics Strip */}
      <section
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6"
        aria-label="Thống kê Background Jobs"
      >
        {statTiles.map((tile) => {
          const active =
            tile.statusId === "" ? applied.status === "" : applied.status === tile.statusId;
          return (
            <button
              key={tile.key}
              type="button"
              data-tone={tile.tone}
              aria-pressed={active}
              onClick={() => handleQuickStatus(tile.statusId)}
              className={`ds-metric-card cursor-pointer text-left transition-all ${
                active ? "border-accent ring-2 ring-accent/25" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-secondary">{tile.label}</div>
                  <div className="mt-1.5 text-2xl font-extrabold tracking-tight tabular-nums text-primary">
                    {stats ? numberFormat.format(tile.value) : "—"}
                  </div>
                </div>
                <div className="ds-metric-icon" aria-hidden="true">
                  {tile.icon}
                </div>
              </div>
            </button>
          );
        })}
      </section>

      <FilterBar
        primaryControls={
          <>
            <div className="w-full sm:min-w-[220px] sm:flex-1">
              <AppTextInput
                label="Tìm kiếm Job"
                value={draft.keyword}
                onChange={(keyword) => setDraft((p) => ({ ...p, keyword }))}
                placeholder="Tên Job…"
                startIcon="search"
                hasClear
                onEnter={handleApply}
              />
            </div>

            <div className="w-full sm:w-[175px]">
              <AppSelect
                label="Trạng thái"
                value={draft.status}
                onChange={(status) => setDraft((p) => ({ ...p, status }))}
                options={STATUS_SELECT_OPTIONS}
                placeholder="Tất cả trạng thái"
                hasSearch={false}
              />
            </div>

            <div className="w-full sm:w-[180px]">
              <AppSelect
                label="Loại Job"
                value={draft.jobType}
                onChange={(jobType) => setDraft((p) => ({ ...p, jobType }))}
                options={TYPE_SELECT_OPTIONS}
                placeholder="Tất cả loại Job"
                hasSearch={false}
              />
            </div>

            <div className="w-full sm:w-[190px]">
              <AppDateInput
                label="Từ ngày"
                value={draft.fromDate}
                max={draft.toDate || undefined}
                onChange={(fromDate) => setDraft((p) => ({ ...p, fromDate }))}
              />
            </div>

            <div className="w-full sm:w-[190px]">
              <AppDateInput
                label="Đến ngày"
                value={draft.toDate}
                min={draft.fromDate || undefined}
                onChange={(toDate) => setDraft((p) => ({ ...p, toDate }))}
              />
            </div>
          </>
        }
        applyLabel="Lọc"
        onApply={handleApply}
        onReset={hasFilters ? handleReset : undefined}
        isDirty={isFilterDirty}
        chips={activeChips}
      />

      <DataTable
        data={items}
        columns={columns}
        idKey={(row) => String(row.id)}
        viewMode={isMobile ? "grid" : "table"}
        isLoading={listLoading}
        error={listError}
        isUnauthorized={isUnauthorized}
        loginNextPath="/admin/background-jobs"
        onRetry={() => setRevision((v) => v + 1)}
        emptyTitle="Chưa có Background Job phù hợp"
        emptyDescription="Không tìm thấy Background Job nào phù hợp với bộ lọc hiện tại."
        emptyActions={
          hasFilters ? (
            <AppButton
              label="Xóa bộ lọc"
              variant="secondary"
              icon={<RotateCcw className="h-4 w-4" />}
              onClick={handleReset}
            />
          ) : undefined
        }
        headerSlot={listHeaderSlot}
        renderCard={(job) => {
          const info = jobStatusInfo(job.status);
          return (
            <ClickableCard
              width="100%"
              padding={4}
              elevation="low"
              label={`Xem chi tiết Job #${job.id} ${job.jobName || ""}`.trim()}
              onClick={() => setSelectedJob(job)}
            >
              <div className="flex w-full flex-col gap-2.5 text-left">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold tabular-nums text-accent">
                    #{job.id}
                  </span>
                  <TagBadge tone={info.badgeVariant} label={info.label} />
                </div>

                <div className="line-clamp-2 text-sm font-semibold text-primary">
                  {job.jobName || "—"}
                </div>

                {job.lastError ? (
                  <p className="line-clamp-2 text-xs text-error">{job.lastError}</p>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs text-secondary">
                  <span>{jobTypeLabel(job.jobType)}</span>
                  <span
                    className={`tabular-nums ${
                      job.retryCount > 0 ? "font-semibold text-warning" : ""
                    }`}
                  >
                    Thử: {job.retryCount} / {job.maxRetryCount}
                  </span>
                  <span className="tabular-nums">{formatJobDateTime(job.scheduledAt)}</span>
                </div>
              </div>
            </ClickableCard>
          );
        }}
        pagination={{
          page,
          pageSize,
          totalItems: total,
          pageSizeOptions: [10, 20, 50],
          onPageChange: setPage,
          onPageSizeChange: (nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          },
          itemLabel: "job",
        }}
      />

      <BackgroundJobDetailDialog job={selectedJob} onClose={() => setSelectedJob(null)} />
    </PageFrame>
  );
}
