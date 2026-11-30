"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import {
  Calendar,
  Clock,
  FileSpreadsheet,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  ActiveStatus,
  AppButton,
  AppIconButton,
  AppPagination,
  AppSearchInput,
  AppSelect,
  ConfirmDialog,
  InlineErrorBanner,
  PageFrame,
  PageHeader,
  PeriodStatusBadge,
  PeriodTypeBadge,
  StatusFilterTabs,
  TagBadge,
  useAppToast,
  type SelectOption,
} from "@/components/ds";
import {
  ACTIVE_STATUS_REGISTRY,
  normalizePeriodType,
  resolvePeriodStatus,
} from "@/design-system/registries";
import { PERIOD_TYPE_REGISTRY } from "@/design-system/registries/orgMeta.registry";
import { formatDate, normalizeVietnamese } from "@/lib/format/formatters";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";
import { evaluationPeriodApi } from "../services/evaluationPeriodApi";
import type { EvaluationPeriodDto } from "../types";
import { EvaluationPeriodEditorDialog } from "./EvaluationPeriodEditorDialog";
import { MyEvaluationMascotAvatar } from "./MyEvaluationMascotAvatar";

interface PeriodProgressMeta {
  percent: number;
  label: string;
  tone: "normal" | "soon" | "done";
  isInWindow: boolean;
}

const DATE_ONLY_OR_MIDNIGHT_RE = /^(\d{4})-(\d{2})-(\d{2})(?:$|T00:00(?::00(?:\.0+)?)?$)/;

function parsePeriodBoundaryMs(value: string | null | undefined, boundary: "start" | "end"): number {
  if (!value) return Number.NaN;
  const trimmed = value.trim();
  if (!trimmed) return Number.NaN;

  const dateOnly = DATE_ONLY_OR_MIDNIGHT_RE.exec(trimmed);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    if (year < 1900) return Number.NaN;
    return boundary === "end"
      ? new Date(year, month - 1, day, 23, 59, 59, 999).getTime()
      : new Date(year, month - 1, day, 0, 0, 0, 0).getTime();
  }

  const parsed = new Date(trimmed);
  if (!Number.isFinite(parsed.getTime()) || parsed.getFullYear() < 1900) {
    return Number.NaN;
  }
  return parsed.getTime();
}

function isSameLocalDay(aMs: number, bMs: number): boolean {
  const a = new Date(aMs);
  const b = new Date(bMs);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function resolvePeriodProgress(
  startDate: string | null | undefined,
  endDate: string | null | undefined,
): PeriodProgressMeta {
  const startMs = parsePeriodBoundaryMs(startDate, "start");
  const endMs = parsePeriodBoundaryMs(endDate, "end");
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) {
    return { percent: 0, label: "Chưa thiết lập hạn", tone: "normal", isInWindow: false };
  }

  const now = Date.now();
  const dayMs = 86_400_000;

  if (now < startMs) {
    const daysUntil = Math.max(1, Math.ceil((startMs - now) / dayMs));
    return {
      percent: 0,
      label: `Mở sau ${daysUntil} ngày`,
      tone: "normal",
      isInWindow: false,
    };
  }

  if (now > endMs) {
    return {
      percent: 100,
      label: "Đã kết thúc thời hạn",
      tone: "done",
      isInWindow: false,
    };
  }

  const span = Math.max(1, endMs - startMs);
  const percent = Math.min(100, Math.max(2, Math.round(((now - startMs) / span) * 100)));
  if (isSameLocalDay(now, endMs)) {
    return {
      percent,
      label: "Hết hạn hôm nay",
      tone: "soon",
      isInWindow: true,
    };
  }

  const daysLeft = Math.max(1, Math.ceil((endMs - now) / dayMs));
  return {
    percent,
    label: `Còn ${daysLeft} ngày`,
    tone: daysLeft <= 3 ? "soon" : "normal",
    isInWindow: true,
  };
}

function getStampParts(item: EvaluationPeriodDto): {
  primary: string;
  sub: string;
  tone: "blue" | "purple" | "cyan" | "orange";
} {
  const type = normalizePeriodType(item.periodType);
  const yr = item.year ? String(item.year) : "";

  if (type === "Month") {
    const primary = item.month ? `T${String(item.month).padStart(2, "0")}` : "THÁNG";
    return { primary, sub: yr || "Kỳ tháng", tone: "blue" };
  }
  if (type === "Quarter") {
    const primary = item.quarter ? `Q${item.quarter}` : "QUÝ";
    return { primary, sub: yr || "Kỳ quý", tone: "purple" };
  }
  if (type === "HaftYear") {
    return { primary: "6T", sub: yr || "6 tháng", tone: "cyan" };
  }
  if (type === "Year") {
    return { primary: yr || "NĂM", sub: "Cả năm", tone: "orange" };
  }
  return { primary: `#${item.id}`, sub: yr || "KPI", tone: "blue" };
}

function getTemplateNames(item: EvaluationPeriodDto): string[] {
  if (Array.isArray(item.templatePeriodDtos) && item.templatePeriodDtos.length > 0) {
    return item.templatePeriodDtos
      .map((tpl) => tpl.templateName?.trim())
      .filter((name): name is string => Boolean(name));
  }
  return [];
}

const PERIOD_TYPE_FILTER_KEYS = ["Month", "Quarter", "HaftYear", "Year"] as const;

const PERIOD_TYPE_FILTER_OPTIONS: SelectOption[] = [
  { value: "", label: "Mọi loại" },
  ...PERIOD_TYPE_FILTER_KEYS.map((key) => ({
    value: key,
    label: PERIOD_TYPE_REGISTRY[key].label,
  })),
];

function countTemplates(item: EvaluationPeriodDto): number {
  return item.templatePeriodDtos?.length || item.listTemplateId?.length || 0;
}

function isOpenStatus(item: EvaluationPeriodDto): boolean {
  const spec = resolvePeriodStatus(item.statusPeriod);
  return Boolean(item.isActive) && spec.badgeVariant === "green";
}

function inferYear(item: EvaluationPeriodDto): number {
  if (item.year && Number.isFinite(item.year)) return item.year;
  if (item.startDate) {
    const d = new Date(item.startDate);
    if (!Number.isNaN(d.getTime())) return d.getFullYear();
  }
  return 0;
}

function PeriodRoadmapSkeleton() {
  return (
    <div className="@container/periods flex flex-col gap-4" aria-busy="true" aria-label="Đang tải lịch kỳ đánh giá">
      <div className="ds-period-spotlight p-3.5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <Skeleton width={48} height={48} radius={4} index={0} />
            <div className="flex flex-col gap-1.5">
              <Skeleton width={150} height={13} index={1} />
              <Skeleton width={210} height={20} index={2} />
              <Skeleton width={240} height={13} index={3} />
            </div>
          </div>
          <Skeleton width={124} height={34} index={2} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 @[620px]/periods:grid-cols-2 @[1040px]/periods:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="ds-period-card gap-2.5 p-3">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <Skeleton width={44} height={44} radius={3} index={idx * 2} />
                <div className="flex flex-col gap-1.5">
                  <Skeleton width={130} height={15} index={idx * 2 + 1} />
                  <Skeleton width={84} height={13} index={idx * 2 + 2} />
                </div>
              </div>
              <Skeleton width={60} height={20} radius="rounded" index={idx * 2 + 1} />
            </div>
            <Skeleton width="100%" height={22} index={idx * 2 + 2} />
            <Skeleton width="76%" height={20} index={idx * 2 + 2} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function EvaluationPeriodListView() {
  const toast = useAppToast();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);
  const [snapshot, setSnapshot] = useState<{
    items: EvaluationPeriodDto[];
    total: number;
  } | null>(null);

  const [selectedYear, setSelectedYear] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("");
  const [search, setSearch] = useState("");

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPeriod, setEditingPeriod] = useState<EvaluationPeriodDto | null>(null);
  const [deletingPeriod, setDeletingPeriod] = useState<EvaluationPeriodDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    setUnauthorized(false);

    evaluationPeriodApi
      .getPage({ page, pageSize, signal: ctrl.signal })
      .then((res) => {
        if (ctrl.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(res.total / pageSize));
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setSnapshot({ items: res.items, total: res.total });
      })
      .catch((cause) => {
        if (isAbortError(cause)) return;
        setUnauthorized(cause instanceof ApiRequestError && cause.status === 401);
        setError(getErrorMessage(cause, "Không tải được danh sách kỳ đánh giá."));
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });

    return () => ctrl.abort();
  }, [page, pageSize, revision]);

  const pageItems = useMemo(() => snapshot?.items ?? [], [snapshot]);
  const totalItems = snapshot?.total ?? 0;

  // Distinct sorted years available on this page (newest first)
  const availableYears = useMemo(() => {
    const set = new Set<number>();
    for (const item of pageItems) {
      const y = inferYear(item);
      if (y > 0) set.add(y);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [pageItems]);

  // Reset selectedYear if no longer present after paging (never during initial empty snapshot)
  useEffect(() => {
    if (snapshot && selectedYear !== "all" && !availableYears.includes(Number(selectedYear))) {
      setSelectedYear("all");
    }
  }, [availableYears, selectedYear, snapshot]);

  const activeCountOnPage = useMemo(
    () => pageItems.filter((p) => Boolean(p.isActive)).length,
    [pageItems],
  );

  const filteredItems = useMemo(() => {
    const needle = normalizeVietnamese(search);
    return pageItems.filter((item) => {
      if (selectedYear !== "all" && inferYear(item) !== Number(selectedYear)) return false;
      if (statusFilter === "active" && !item.isActive) return false;
      if (statusFilter === "inactive" && item.isActive) return false;
      if (typeFilter && normalizePeriodType(item.periodType) !== typeFilter) return false;
      if (needle) {
        const hay = [item.name, String(item.id), ...getTemplateNames(item)]
          .map(normalizeVietnamese)
          .join(" ");
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [pageItems, search, selectedYear, statusFilter, typeFilter]);

  // Pick single most relevant open/active period for the top Spotlight Banner
  const spotlightPeriod = useMemo(() => {
    const candidates = filteredItems.filter((item) => isOpenStatus(item));
    if (candidates.length === 0) return null;
    // Prefer a period whose date window contains today, otherwise newest by startDate / id
    const inWindow = candidates.find(
      (item) => resolvePeriodProgress(item.startDate, item.endDate).isInWindow,
    );
    if (inWindow) return inWindow;
    return [...candidates].sort((a, b) => {
      const aTime = a.startDate ? Date.parse(a.startDate) : 0;
      const bTime = b.startDate ? Date.parse(b.startDate) : 0;
      return bTime - aTime || b.id - a.id;
    })[0];
  }, [filteredItems]);

  // Remaining periods grouped cleanly by Year (descending)
  const yearGroups = useMemo(() => {
    const rest = spotlightPeriod
      ? filteredItems.filter((item) => item.id !== spotlightPeriod.id)
      : filteredItems;

    const map = new Map<number, EvaluationPeriodDto[]>();
    for (const item of rest) {
      const y = inferYear(item);
      const bucket = map.get(y) ?? [];
      bucket.push(item);
      map.set(y, bucket);
    }

    return Array.from(map.entries())
      .sort(([yearA], [yearB]) => yearB - yearA)
      .map(([year, list]) => {
        const sorted = [...list].sort((a, b) => {
          const openDiff = Number(isOpenStatus(b)) - Number(isOpenStatus(a));
          if (openDiff !== 0) return openDiff;
          const aTime = a.startDate ? Date.parse(a.startDate) : 0;
          const bTime = b.startDate ? Date.parse(b.startDate) : 0;
          return bTime - aTime || b.id - a.id;
        });
        return {
          year,
          label: year > 0 ? `Năm ${year}` : "Chưa phân năm",
          openCount: sorted.filter(isOpenStatus).length,
          items: sorted,
        };
      });
  }, [filteredItems, spotlightPeriod]);

  const hasActiveFilter =
    selectedYear !== "all" ||
    statusFilter !== "all" ||
    Boolean(typeFilter) ||
    search.trim().length > 0;

  const isInitialLoading = loading && snapshot === null;

  const openCreate = () => {
    setEditingPeriod(null);
    setEditorOpen(true);
  };

  const openEdit = (period: EvaluationPeriodDto) => {
    setEditingPeriod(period);
    setEditorOpen(true);
  };

  const handleResetFilters = () => {
    setSelectedYear("all");
    setStatusFilter("all");
    setTypeFilter("");
    setSearch("");
  };

  const handleConfirmDelete = async () => {
    if (!deletingPeriod) return;
    setDeleting(true);
    try {
      await evaluationPeriodApi.remove(deletingPeriod.id);
      toast("success", `Đã xóa kỳ đánh giá "${deletingPeriod.name}".`);
      setDeletingPeriod(null);
      setRevision((v) => v + 1);
    } catch (cause) {
      toast("error", getErrorMessage(cause, "Không thể xóa kỳ đánh giá."));
    } finally {
      setDeleting(false);
    }
  };

  const spotlightMeta = spotlightPeriod
    ? resolvePeriodProgress(spotlightPeriod.startDate, spotlightPeriod.endDate)
    : null;
  const spotlightStamp = spotlightPeriod ? getStampParts(spotlightPeriod) : null;
  const spotlightTemplates = spotlightPeriod ? getTemplateNames(spotlightPeriod) : [];
  const spotlightTemplateCount = spotlightPeriod ? countTemplates(spotlightPeriod) : 0;

  return (
    <PageFrame maxWidth="full">
      <PageHeader
        artwork="organization"
        icon={<Calendar className="h-5 w-5" />}
        title="Kỳ đánh giá KPI"
        description="Theo dõi chu kỳ đánh giá theo năm, thời hạn mở kỳ và biểu mẫu áp dụng."
        actions={
          <>
            <AppButton
              label="Làm mới"
              variant="secondary"
              size="sm"
              icon={<RefreshCw className="h-4 w-4" />}
              isLoading={loading && snapshot !== null}
              onClick={() => setRevision((v) => v + 1)}
            />
            <AppButton
              label="Thêm kỳ đánh giá"
              variant="primary"
              size="sm"
              icon={<Plus className="h-4 w-4" />}
              onClick={openCreate}
            />
          </>
        }
      />

      {/* Single-Row Year + Type + Status + Search Control Bar */}
      <div className="ds-eval-toolbar flex flex-wrap items-center gap-2 px-2.5 py-2 lg:flex-nowrap">
        {/* Year Pills */}
        <div
          className="flex shrink-0 flex-wrap items-center gap-1"
          role="group"
          aria-label="Lọc theo năm"
        >
          <button
            type="button"
            data-active={selectedYear === "all" ? "true" : undefined}
            onClick={() => setSelectedYear("all")}
            className="ds-period-year-pill"
            title={`Tất cả năm (${totalItems})`}
          >
            <span>Tất cả</span>
          </button>
          {availableYears.map((yr) => (
            <button
              key={yr}
              type="button"
              data-active={selectedYear === String(yr) ? "true" : undefined}
              onClick={() => setSelectedYear(String(yr))}
              className="ds-period-year-pill"
            >
              {yr}
            </button>
          ))}
        </div>

        <div className="w-[116px] shrink-0">
          <AppSelect
            label="Loại kỳ"
            isLabelHidden
            size="sm"
            value={typeFilter}
            onChange={setTypeFilter}
            options={PERIOD_TYPE_FILTER_OPTIONS}
            hasClear={false}
            hasSearch={false}
          />
        </div>

        <div className="shrink-0">
          <StatusFilterTabs
            label="Trạng thái kích hoạt"
            value={statusFilter}
            onChange={setStatusFilter}
            items={[
              { value: "all", label: "Tất cả", count: pageItems.length },
              {
                value: "active",
                label: ACTIVE_STATUS_REGISTRY.active.shortLabel,
                count: activeCountOnPage,
              },
              {
                value: "inactive",
                label: ACTIVE_STATUS_REGISTRY.inactive.shortLabel,
                count: pageItems.length - activeCountOnPage,
              },
            ]}
          />
        </div>

        <div className="w-full min-w-[140px] flex-1 lg:ml-auto lg:max-w-[216px]">
          <AppSearchInput
            label="Tìm kỳ đánh giá"
            placeholder="Tìm tên kỳ, biểu mẫu..."
            value={search}
            onChange={setSearch}
          />
        </div>
      </div>

      {/* Main Annual Roadmap Content */}
      {error ? (
        <div className="ds-eval-list-shell p-5">
          <InlineErrorBanner
            message={error}
            isUnauthorized={unauthorized}
            loginNextPath="/manager/kpi-evaluation-periods"
            onRetry={() => setRevision((v) => v + 1)}
          />
        </div>
      ) : isInitialLoading ? (
        <PeriodRoadmapSkeleton />
      ) : filteredItems.length === 0 ? (
        <div className="ds-eval-list-shell flex flex-col items-center justify-center gap-4 px-6 py-12 text-center ds-fade-in">
          <MyEvaluationMascotAvatar mood={hasActiveFilter ? "curious" : "idle"} size={92} />
          <div className="max-w-md">
            <h3 className="text-base font-bold text-primary">
              {hasActiveFilter ? "Không có kỳ đánh giá khớp bộ lọc" : "Chưa có kỳ đánh giá nào"}
            </h3>
            <p className="mt-1 text-sm text-secondary">
              {hasActiveFilter
                ? "Thử chọn năm khác, đổi loại kỳ hoặc xóa từ khóa tìm kiếm."
                : "Tạo kỳ đánh giá đầu tiên để bắt đầu mở đợt chấm điểm KPI."}
            </p>
          </div>
          {hasActiveFilter ? (
            <AppButton
              label="Xóa bộ lọc"
              variant="secondary"
              size="sm"
              onClick={handleResetFilters}
            />
          ) : (
            <AppButton
              label="Thêm kỳ đánh giá"
              variant="primary"
              size="sm"
              icon={<Plus className="h-4 w-4" />}
              onClick={openCreate}
            />
          )}
        </div>
      ) : (
        <div className="@container/periods flex flex-col gap-4 ds-fade-in">
          {/* Compact Spotlight Card: Current Open Period */}
          {spotlightPeriod && spotlightMeta && spotlightStamp ? (
            <section aria-label="Kỳ đánh giá tiêu điểm" className="ds-period-spotlight p-3.5 sm:px-4 sm:py-3.5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="ds-period-stamp" aria-hidden="true">
                    <span className="text-base font-extrabold leading-none tracking-tight">
                      {spotlightStamp.primary}
                    </span>
                    <span className="mt-1 text-[10px] font-semibold uppercase opacity-80">
                      {spotlightStamp.sub}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-accent">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        <span>Tiêu điểm</span>
                      </span>
                      <PeriodTypeBadge periodType={spotlightPeriod.periodType} />
                      <PeriodStatusBadge status={spotlightPeriod.statusPeriod} />
                    </div>

                    <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                      <button
                        type="button"
                        onClick={() => openEdit(spotlightPeriod)}
                        className="max-w-full truncate text-left text-lg font-extrabold tracking-tight text-primary ds-interactive hover:text-accent"
                        title={spotlightPeriod.name}
                      >
                        {spotlightPeriod.name}
                      </button>

                      <span className="inline-flex items-center gap-1.5 text-xs font-medium tabular-nums text-secondary">
                        <Clock className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
                        <span>
                          {formatDate(spotlightPeriod.startDate)} →{" "}
                          {formatDate(spotlightPeriod.endDate)}
                        </span>
                      </span>
                      <span className="text-xs font-semibold text-primary">{spotlightMeta.label}</span>
                      <span className="font-mono text-xs text-secondary">#{spotlightPeriod.id}</span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <AppButton
                    label="Chỉnh sửa"
                    variant="secondary"
                    size="sm"
                    icon={<Pencil className="h-3.5 w-3.5" />}
                    onClick={() => openEdit(spotlightPeriod)}
                  />
                  <AppIconButton
                    label="Xóa kỳ đánh giá"
                    tooltip="Xóa"
                    icon={<Trash2 className="h-4 w-4 text-error" />}
                    onClick={() => setDeletingPeriod(spotlightPeriod)}
                  />
                </div>
              </div>

              {/* Elapsed Time Progress + Real Template Name Chips */}
              <div className="mt-3 grid grid-cols-1 gap-3 border-t border-border pt-2.5 lg:grid-cols-[minmax(200px,260px)_minmax(0,1fr)] lg:items-center">
                <ProgressBar
                  label="Tiến độ thời hạn kỳ"
                  value={spotlightMeta.percent}
                  max={100}
                  hasValueLabel
                  variant={spotlightMeta.tone === "soon" ? "warning" : "accent"}
                />

                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <span className="mr-1 inline-flex items-center gap-1 text-xs font-semibold text-secondary">
                    <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Biểu mẫu:</span>
                  </span>
                  {spotlightTemplates.length > 0 ? (
                    <>
                      {spotlightTemplates.slice(0, 3).map((tplName, idx) => (
                        <span
                          key={`${spotlightPeriod.id}-stpl-${idx}`}
                          className="ds-period-tpl-chip"
                          title={tplName}
                        >
                          <span className="max-w-[220px] truncate">{tplName}</span>
                        </span>
                      ))}
                      {spotlightTemplates.length > 3 ? (
                        <TagBadge
                          label={`+${spotlightTemplates.length - 3} mẫu`}
                          tone="neutral"
                        />
                      ) : null}
                    </>
                  ) : (
                    <span className="text-xs font-medium text-secondary">
                      {spotlightTemplateCount} biểu mẫu
                    </span>
                  )}
                </div>
              </div>
            </section>
          ) : null}

          {/* Year-Grouped Season Calendar Grids */}
          {yearGroups.map((group) => (
            <section key={group.year} aria-label={group.label} className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2.5">
                <h2 className="text-sm font-extrabold tracking-tight text-primary">
                  {group.label}
                </h2>
                <TagBadge
                  label={`${group.items.length} kỳ${group.openCount > 0 ? ` · ${group.openCount} đang mở` : ""}`}
                  tone="neutral"
                />
                <div className="flex-1">
                  <Divider />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 @[620px]/periods:grid-cols-2 @[1040px]/periods:grid-cols-3">
                {group.items.map((item) => {
                  const open = isOpenStatus(item);
                  const stamp = getStampParts(item);
                  const meta = resolvePeriodProgress(item.startDate, item.endDate);
                  const tplNames = getTemplateNames(item);
                  const tplCount = countTemplates(item);

                  return (
                    <Card
                      key={item.id}
                      variant={open ? "default" : "muted"}
                      padding={3}
                      data-muted={!open ? "true" : undefined}
                      className="ds-period-card flex flex-col gap-2.5"
                    >
                      {/* Top Row: Calendar Stamp + Title + Open/Closed Status */}
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex min-w-0 flex-1 items-start gap-2.5">
                          <div
                            className="ds-period-stamp-sm"
                            data-tone={open ? stamp.tone : "neutral"}
                            aria-hidden="true"
                          >
                            <span className="text-sm font-extrabold leading-none tracking-tight">
                              {stamp.primary}
                            </span>
                            <span className="mt-1 text-[10px] font-semibold opacity-80">
                              {stamp.sub}
                            </span>
                          </div>

                          <div className="min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              className="block max-w-full truncate text-left text-sm font-bold leading-snug text-primary ds-interactive hover:text-accent"
                              title={item.name}
                            >
                              {item.name}
                            </button>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <PeriodTypeBadge periodType={item.periodType} />
                              <span className="font-mono text-[11px] text-secondary">
                                #{item.id}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0">
                          <PeriodStatusBadge status={item.statusPeriod} />
                        </div>
                      </div>

                      {/* Schedule Window + Astryx ProgressBar */}
                      <div className="flex flex-col gap-1">
                        <div className="flex min-w-0 items-center justify-between gap-2 text-xs">
                          <span
                            className="inline-flex min-w-0 items-center gap-1.5 tabular-nums text-secondary"
                            title={`${formatDate(item.startDate)} → ${formatDate(item.endDate)}`}
                          >
                            <Clock className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
                            <span className="truncate">
                              {formatDate(item.startDate)} → {formatDate(item.endDate)}
                            </span>
                          </span>
                          <span className="shrink-0 font-semibold text-primary">{meta.label}</span>
                        </div>
                        <ProgressBar
                          label={`Tiến độ ${item.name}`}
                          isLabelHidden
                          value={meta.percent}
                          max={100}
                          variant={
                            meta.tone === "soon"
                              ? "warning"
                              : meta.tone === "done"
                                ? "neutral"
                                : "accent"
                          }
                        />
                      </div>

                      {/* Real Applied Templates */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {tplNames.length > 0 ? (
                          <>
                            {tplNames.slice(0, 2).map((tplName, idx) => (
                              <span
                                key={`${item.id}-tpl-${idx}`}
                                className="ds-period-tpl-chip"
                                title={tplName}
                              >
                                <FileSpreadsheet
                                  className="h-3 w-3 shrink-0 text-secondary"
                                  aria-hidden="true"
                                />
                                <span className="max-w-[168px] truncate">{tplName}</span>
                              </span>
                            ))}
                            {tplNames.length > 2 ? (
                              <TagBadge
                                label={`+${tplNames.length - 2} mẫu`}
                                tone="neutral"
                              />
                            ) : null}
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs text-secondary">
                            <FileSpreadsheet className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
                            <span>{tplCount} biểu mẫu áp dụng</span>
                          </span>
                        )}
                      </div>

                      {/* Card Footer */}
                      <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-2">
                        <ActiveStatus isActive={item.isActive} compact />

                        <div className="flex items-center gap-1">
                          <AppButton
                            label="Sửa"
                            variant="secondary"
                            size="sm"
                            icon={<Pencil className="h-3.5 w-3.5" />}
                            onClick={() => openEdit(item)}
                          />
                          <AppIconButton
                            label="Xóa kỳ đánh giá"
                            tooltip="Xóa"
                            icon={<Trash2 className="h-4 w-4 text-error" />}
                            onClick={() => setDeletingPeriod(item)}
                          />
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {!error && !isInitialLoading && (totalItems > pageSize || page > 1 || totalItems > 0) ? (
        <AppPagination
          page={page}
          pageSize={pageSize}
          totalItems={totalItems}
          pageSizeOptions={[10, 20, 50]}
          onPageChange={setPage}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          }}
          itemLabel="kỳ đánh giá"
        />
      ) : null}

      <EvaluationPeriodEditorDialog
        isOpen={editorOpen}
        editingId={editingPeriod?.id ?? null}
        fallbackPeriod={editingPeriod}
        onOpenChange={setEditorOpen}
        onSaved={() => setRevision((v) => v + 1)}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingPeriod)}
        onOpenChange={(open) => {
          if (!open) setDeletingPeriod(null);
        }}
        title="Xóa kỳ đánh giá?"
        description={
          deletingPeriod ? (
            <>
              Bạn đang xóa{" "}
              <strong className="font-semibold text-primary">{deletingPeriod.name}</strong>. Thao
              tác này không thể hoàn tác.
            </>
          ) : (
            ""
          )
        }
        cancelLabel="Giữ lại"
        confirmLabel="Xóa kỳ đánh giá"
        isLoading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </PageFrame>
  );
}
