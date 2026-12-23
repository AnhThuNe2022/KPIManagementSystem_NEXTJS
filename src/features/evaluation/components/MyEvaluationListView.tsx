"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  UserCheck,
} from "lucide-react";
import {
  ActiveFilterChips,
  AppButton,
  AppEmptyState,
  AppPagination,
  AppSearchInput,
  EvaluationStatusBadge,
  InlineErrorBanner,
  PageFrame,
  PageHeader,
  StatusFilterTabs,
  TagBadge,
} from "@/components/ds";
import {
  formatEvaluationStatusLabel,
  isEditableEvaluationStatus,
  resolveEvaluationStatusGroup,
} from "@/design-system/registries";
import { formatDate, normalizeVietnamese } from "@/lib/format/formatters";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";
import { evaluationApi } from "../services/evaluationApi";
import type { EvaluationDto } from "../types";
import type { MascotMood } from "./MyEvaluationMascotAvatar";
import {
  MyEvaluationProfileSidebar,
  type LatestEvaluationSummary,
} from "./MyEvaluationProfileSidebar";

function canUpdateEvaluation(row: EvaluationDto): boolean {
  return isEditableEvaluationStatus(row.status) && (row.evalPeriodTemplateId ?? 0) > 0;
}

function pickLatestEvaluation(items: EvaluationDto[]): LatestEvaluationSummary | null {
  if (items.length === 0) return null;
  let best = items[0];
  let bestTime = best.submitDate ? Date.parse(best.submitDate) : Number.NaN;
  for (let i = 1; i < items.length; i += 1) {
    const candidate = items[i];
    const candidateTime = candidate.submitDate ? Date.parse(candidate.submitDate) : Number.NaN;
    if (!Number.isNaN(candidateTime) && (Number.isNaN(bestTime) || candidateTime > bestTime)) {
      best = candidate;
      bestTime = candidateTime;
    }
  }
  return {
    id: best.id,
    period: best.period,
    status: best.status,
  };
}

function resolveRowVisual(status: string): {
  tone: "orange" | "green" | "red" | "blue";
  icon: React.ReactNode;
} {
  const group = resolveEvaluationStatusGroup(status);
  if (group === "done") {
    return { tone: "green", icon: <CheckCircle2 className="h-5 w-5" /> };
  }
  if (group === "waiting") {
    return { tone: "orange", icon: <Clock className="h-5 w-5" /> };
  }
  if (group === "rejected") {
    return { tone: "red", icon: <AlertCircle className="h-5 w-5" /> };
  }
  return { tone: "blue", icon: <FileText className="h-5 w-5" /> };
}

function EvaluationListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div
      className="overflow-hidden rounded-[18px] border border-border bg-card shadow-[0_1px_3px_0_color-mix(in_srgb,var(--shell-shadow-soft)_65%,transparent)]"
      aria-busy="true"
      aria-label="Đang tải danh sách bản đánh giá"
    >
      <div className="flex items-center justify-between border-b border-border bg-[linear-gradient(180deg,color-mix(in_srgb,var(--shell-well)_65%,var(--color-background-surface))_0%,var(--color-background-surface)_100%)] px-4 py-2">
        <Skeleton width={160} height={16} index={0} />
        <Skeleton width={96} height={14} index={1} />
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="flex flex-col gap-2.5 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Skeleton width={38} height={38} radius={3} index={idx * 3} />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Skeleton width="66%" height={16} index={idx * 3 + 1} />
                <Skeleton width="48%" height={13} index={idx * 3 + 2} />
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Skeleton width={132} height={24} radius="rounded" index={idx * 3 + 1} />
              <Skeleton width={76} height={34} index={idx * 3 + 2} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function parseInitialStatusParam(raw: string | null): {
  group: string;
  subFilter: "" | "rejected" | "draft";
} {
  const norm = (raw ?? "").trim().toLowerCase();
  if (norm === "waiting" || norm === "done" || norm === "other") {
    return { group: norm, subFilter: "" };
  }
  if (norm === "rejected") {
    return { group: "other", subFilter: "rejected" };
  }
  if (norm === "draft") {
    return { group: "other", subFilter: "draft" };
  }
  return { group: "all", subFilter: "" };
}

export function MyEvaluationListView() {
  const searchParams = useSearchParams();
  const statusParam = searchParams.get("status");
  const initialStatus = useMemo(() => parseInitialStatusParam(statusParam), [statusParam]);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);
  const [snapshot, setSnapshot] = useState<{
    items: EvaluationDto[];
    total: number;
  } | null>(null);
  const [latestEvaluation, setLatestEvaluation] = useState<LatestEvaluationSummary | null>(null);

  const [statusGroup, setStatusGroup] = useState(initialStatus.group);
  const [subStatusFilter, setSubStatusFilter] = useState<"" | "rejected" | "draft">(
    initialStatus.subFilter,
  );
  const [search, setSearch] = useState("");
  const [mascotMood, setMascotMood] = useState<MascotMood>("idle");

  useEffect(() => {
    const parsed = parseInitialStatusParam(statusParam);
    setStatusGroup(parsed.group);
    setSubStatusFilter(parsed.subFilter);
  }, [statusParam]);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    setUnauthorized(false);

    evaluationApi
      .getMyPaged({ page, pageSize, signal: ctrl.signal })
      .then((res) => {
        if (ctrl.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(res.total / pageSize));
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setSnapshot({ items: res.items, total: res.total });
        if (page === 1) {
          setLatestEvaluation(pickLatestEvaluation(res.items));
        }
      })
      .catch((cause) => {
        if (isAbortError(cause)) return;
        setUnauthorized(cause instanceof ApiRequestError && cause.status === 401);
        setError(getErrorMessage(cause, "Không tải được danh sách bản đánh giá của bạn."));
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });

    return () => ctrl.abort();
  }, [page, pageSize, revision]);

  const pageItems = useMemo(() => snapshot?.items ?? [], [snapshot]);
  const totalItems = snapshot?.total ?? 0;

  const groupCounts = useMemo(() => {
    const counts = { all: pageItems.length, waiting: 0, done: 0, editable: 0 };
    for (const item of pageItems) {
      const group = resolveEvaluationStatusGroup(item.status);
      if (group === "waiting") counts.waiting += 1;
      else if (group === "done") counts.done += 1;
      else if (canUpdateEvaluation(item)) counts.editable += 1;
    }
    return counts;
  }, [pageItems]);

  const filteredItems = useMemo<EvaluationDto[]>(() => {
    const needle = normalizeVietnamese(search);
    return pageItems.filter((item) => {
      const group = resolveEvaluationStatusGroup(item.status);
      if (statusGroup === "waiting" && group !== "waiting") return false;
      if (statusGroup === "done" && group !== "done") return false;
      if (subStatusFilter === "rejected") {
        if (group !== "rejected") return false;
      } else if (subStatusFilter === "draft") {
        if (!isEditableEvaluationStatus(item.status) || group === "rejected") return false;
      } else if (statusGroup === "other" && !canUpdateEvaluation(item)) {
        return false;
      }
      if (needle) {
        const statusLabel = formatEvaluationStatusLabel(item.status, " và ");
        const hay = [
          item.templateName,
          item.period,
          statusLabel,
          item.departmentName,
          item.strDirectManager,
        ]
          .map(normalizeVietnamese)
          .join(" ");
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [pageItems, search, statusGroup, subStatusFilter]);

  const hasActiveFilter =
    statusGroup !== "all" || subStatusFilter !== "" || search.trim().length > 0;
  const isInitialLoading = loading && snapshot === null;
  const hasEditableRow = useMemo(
    () => filteredItems.some(canUpdateEvaluation),
    [filteredItems],
  );

  return (
    <PageFrame maxWidth="full">
      {/* Balanced 2-column executive workspace: PageHeader + List (left) | Full-height Deoca CV Sidebar starting flush at top (right) */}
      <div className="@container/page w-full">
        <div className="grid grid-cols-1 items-start gap-3.5 @[900px]/page:grid-cols-[minmax(0,1fr)_16.75rem] @[900px]/page:items-stretch @[1280px]/page:grid-cols-[minmax(0,1fr)_19rem]">
          {/* Left column: Deoca PageHeader + Filter toolbar + Unified elevated evaluation list + Pagination */}
          <section
            aria-label="Danh sách bản đánh giá của tôi"
            className="@container/list order-2 flex min-w-0 flex-col gap-3 @[900px]/page:order-1"
          >
            <PageHeader
              artwork="personal"
              title="Đánh giá của tôi"
              icon={<ClipboardCheck className="h-6 w-6" />}
              actions={
                <div
                  onMouseEnter={() => setMascotMood("refresh")}
                  onMouseLeave={() => setMascotMood("idle")}
                >
                  <AppButton
                    label="Làm mới"
                    variant="secondary"
                    size="md"
                    icon={<RefreshCw className="h-4 w-4" />}
                    isLoading={loading && snapshot !== null}
                    onClick={() => setRevision((v) => v + 1)}
                  />
                </div>
              }
            />

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[18px] border border-border bg-card px-2.5 py-2 shadow-[0_1px_3px_0_color-mix(in_srgb,var(--shell-shadow-soft)_65%,transparent)] @[640px]/list:flex-nowrap">
              <div className="min-w-0 shrink-0">
                <StatusFilterTabs
                  label="Nhóm trạng thái"
                  value={statusGroup}
                  onChange={(next) => {
                    setStatusGroup(next);
                    setSubStatusFilter("");
                  }}
                  items={[
                    { value: "all", label: "Tất cả", count: groupCounts.all },
                    {
                      value: "waiting",
                      label: "Đang xử lý",
                      count: groupCounts.waiting,
                      tone: "orange",
                    },
                    {
                      value: "done",
                      label: "Hoàn thành",
                      count: groupCounts.done,
                      tone: "green",
                    },
                    {
                      value: "other",
                      label: "Cần sửa",
                      count: groupCounts.editable,
                      tone: "neutral",
                    },
                  ]}
                />
              </div>
              <div
                className="w-full @[640px]/list:min-w-[140px] @[640px]/list:max-w-[230px] @[640px]/list:flex-1"
                onFocus={() => setMascotMood("curious")}
                onBlur={() => setMascotMood("idle")}
                onMouseEnter={() => setMascotMood("curious")}
                onMouseLeave={() => setMascotMood("idle")}
              >
                <AppSearchInput
                  label="Tìm bản đánh giá"
                  placeholder="Tìm kỳ, biểu mẫu..."
                  value={search}
                  onChange={setSearch}
                />
              </div>
            </div>

            {subStatusFilter ? (
              <ActiveFilterChips
                chips={[
                  {
                    key: "sub-status",
                    label:
                      subStatusFilter === "rejected"
                        ? "Phiếu bị trả lại"
                        : "Phiếu đang lưu nháp",
                    onRemove: () => setSubStatusFilter(""),
                  },
                ]}
              />
            ) : null}

            {error ? (
              <div className="rounded-[18px] border border-border bg-card p-4 shadow-[0_1px_3px_0_color-mix(in_srgb,var(--shell-shadow-soft)_65%,transparent)]">
                <InlineErrorBanner
                  message={error}
                  isUnauthorized={unauthorized}
                  loginNextPath="/my/evaluation"
                  onRetry={() => setRevision((v) => v + 1)}
                />
              </div>
            ) : isInitialLoading ? (
              <EvaluationListSkeleton count={Math.min(pageSize, 5)} />
            ) : filteredItems.length === 0 ? (
              <div className="flex flex-1 items-center justify-center rounded-[18px] border border-border bg-card px-4 py-10 shadow-[0_1px_3px_0_color-mix(in_srgb,var(--shell-shadow-soft)_65%,transparent)]">
                <AppEmptyState
                  icon={<ClipboardCheck className="h-6 w-6 text-accent" />}
                  title={
                    hasActiveFilter
                      ? "Không tìm thấy bản đánh giá phù hợp"
                      : "Chưa có bản đánh giá nào"
                  }
                  description={
                    hasActiveFilter
                      ? "Thử chuyển nhóm trạng thái khác hoặc xóa từ khóa tìm kiếm."
                      : "Bạn chưa có bản đánh giá KPI nào. Tạo bản đánh giá đầu tiên để gửi quản lý phê duyệt."
                  }
                  actions={
                    hasActiveFilter ? (
                      <AppButton
                        label="Xóa bộ lọc"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setStatusGroup("all");
                          setSubStatusFilter("");
                          setSearch("");
                        }}
                      />
                    ) : (
                      <AppButton
                        label="Tạo bản đánh giá"
                        variant="primary"
                        size="sm"
                        icon={<Plus className="h-4 w-4" />}
                        href="/kpievaluation"
                      />
                    )
                  }
                />
              </div>
            ) : (
              <div className="ds-fade-in flex flex-col overflow-hidden rounded-[18px] border border-border bg-card shadow-[0_1px_3px_0_color-mix(in_srgb,var(--shell-shadow-soft)_65%,transparent)]">
                {/* Subtle unified 3-column list header bar matching desktop row grid */}
                <div
                  className={`flex items-center justify-between gap-3 border-b border-border bg-[linear-gradient(180deg,color-mix(in_srgb,var(--shell-well)_65%,var(--color-background-surface))_0%,var(--color-background-surface)_100%)] px-4 py-2.5 text-xs font-semibold text-secondary @[720px]/list:grid @[720px]/list:gap-4 ${
                    hasEditableRow
                      ? "@[720px]/list:grid-cols-[minmax(0,1fr)_188px_206px] @[960px]/list:grid-cols-[minmax(0,1fr)_224px_214px]"
                      : "@[720px]/list:grid-cols-[minmax(0,1fr)_188px_96px] @[960px]/list:grid-cols-[minmax(0,1fr)_224px_96px]"
                  }`}
                >
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <ClipboardCheck className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                    <span className="truncate text-primary">Bản đánh giá cá nhân</span>
                    <TagBadge label={String(filteredItems.length)} tone="neutral" />
                    {hasActiveFilter && totalItems > pageSize ? (
                      <span className="hidden text-[11px] font-medium text-secondary sm:inline">
                        (đang lọc trong trang hiện tại)
                      </span>
                    ) : null}
                  </span>
                  <span className="hidden @[720px]/list:block">Trạng thái</span>
                  <span className="hidden text-right @[720px]/list:block">Thao tác</span>
                  <span className="@[720px]/list:hidden">Trạng thái & Thao tác</span>
                </div>

                {/* Cohesive divided rows with Deoca status-tinted icon tiles */}
                <ul className="divide-y divide-border">
                  {filteredItems.map((row) => {
                    const title = row.templateName?.trim() || `Phiếu đánh giá #${row.id}`;
                    const editable = canUpdateEvaluation(row);
                    const submittedText = formatDate(row.submitDate);
                    const visual = resolveRowVisual(row.status);
                    const rowGroup = resolveEvaluationStatusGroup(row.status);
                    const rowHoverMood: MascotMood =
                      rowGroup === "done"
                        ? "happy"
                        : rowGroup === "rejected"
                          ? "determined"
                          : "curious";

                    return (
                      <li
                        key={row.id}
                        onMouseEnter={() => setMascotMood(rowHoverMood)}
                        onMouseLeave={() => setMascotMood("idle")}
                        className={`flex flex-col gap-3 px-4 py-3.5 transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--shell-hover-wash)_52%,var(--color-background-surface))] @[720px]/list:grid @[720px]/list:items-center @[720px]/list:gap-4 ${
                          hasEditableRow
                            ? "@[720px]/list:grid-cols-[minmax(0,1fr)_188px_206px] @[960px]/list:grid-cols-[minmax(0,1fr)_224px_214px]"
                            : "@[720px]/list:grid-cols-[minmax(0,1fr)_188px_96px] @[960px]/list:grid-cols-[minmax(0,1fr)_224px_96px]"
                        }`}
                      >
                        <div className="flex min-w-0 items-start gap-3.5 @[720px]/list:items-center">
                          <span
                            className={`inline-grid h-10 w-10 shrink-0 place-items-center rounded-[12px] border ${
                              visual.tone === "orange"
                                ? "border-[var(--ribbon-orange-border)] bg-[var(--ribbon-orange-bg)] text-[var(--ribbon-orange-ink)]"
                                : visual.tone === "green"
                                  ? "border-[var(--ribbon-green-border)] bg-[var(--ribbon-green-bg)] text-[var(--ribbon-green-ink)]"
                                  : visual.tone === "red"
                                    ? "border-[var(--ribbon-red-border)] bg-[var(--ribbon-red-bg)] text-[var(--ribbon-red-ink)]"
                                    : "border-[var(--ribbon-blue-border)] bg-[var(--ribbon-blue-bg)] text-[var(--ribbon-blue-ink)]"
                            }`}
                            aria-hidden="true"
                          >
                            {visual.icon}
                          </span>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
                              <Link
                                href={`/evaluationDetail/${row.id}`}
                                onMouseEnter={() => setMascotMood("surprised")}
                                onMouseLeave={() => setMascotMood(rowHoverMood)}
                                className="max-w-full truncate text-sm font-bold leading-snug text-primary ds-interactive hover:text-accent"
                                title={title}
                              >
                                {title}
                              </Link>
                              {row.period?.trim() ? (
                                <span
                                  className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-[7px] border border-[var(--ribbon-purple-border)] bg-[var(--ribbon-purple-bg)] px-2.5 py-[3px] text-xs font-semibold leading-[1.45] text-[var(--ribbon-purple-ink)]"
                                  title={row.period.trim()}
                                >
                                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  <span className="truncate">{row.period.trim()}</span>
                                </span>
                              ) : null}
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-secondary">
                              {row.departmentName ? (
                                <span
                                  className="inline-flex max-w-[240px] min-w-0 items-center gap-1.5 @[840px]/list:max-w-[300px]"
                                  title={row.departmentName}
                                >
                                  <Building2
                                    className="h-3.5 w-3.5 shrink-0 opacity-75"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">{row.departmentName}</span>
                                </span>
                              ) : null}

                              {row.strDirectManager ? (
                                <span
                                  className="inline-flex max-w-[180px] min-w-0 items-center gap-1.5"
                                  title={`Quản lý trực tiếp: ${row.strDirectManager}`}
                                >
                                  <UserCheck
                                    className="h-3.5 w-3.5 shrink-0 opacity-75"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">QL: {row.strDirectManager}</span>
                                </span>
                              ) : null}

                              <span className="inline-flex shrink-0 items-center gap-1.5 tabular-nums">
                                <Clock className="ds-clock-icon h-3.5 w-3.5" aria-hidden="true" />
                                <span>
                                  {submittedText === "—" ? "Chưa nộp" : `Nộp ${submittedText}`}
                                </span>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 pl-[54px] @[720px]/list:contents">
                          <div className="min-w-0 max-w-full">
                            <EvaluationStatusBadge status={row.status} />
                          </div>

                          <div className="flex shrink-0 flex-nowrap items-center justify-end gap-1.5">
                            {/* Preserve exact legacy routes; always anchor "Xem" at the far right */}
                            {editable ? (
                              <div
                                onMouseEnter={() => setMascotMood("determined")}
                                onMouseLeave={() => setMascotMood(rowHoverMood)}
                              >
                                <AppButton
                                  label="Cập nhật"
                                  variant="primary"
                                  size="sm"
                                  icon={<Pencil className="h-3.5 w-3.5" />}
                                  href={`/kpievaluation/${row.evalPeriodTemplateId}`}
                                />
                              </div>
                            ) : null}
                            <div
                              onMouseEnter={() => setMascotMood("surprised")}
                              onMouseLeave={() => setMascotMood(rowHoverMood)}
                            >
                              <AppButton
                                label="Xem"
                                variant="secondary"
                                size="sm"
                                icon={<Eye className="h-3.5 w-3.5" />}
                                href={`/evaluationDetail/${row.id}`}
                              />
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {!error && !isInitialLoading && (totalItems > pageSize || page > 1 || totalItems > 0) ? (
              <AppPagination
                page={page}
                pageSize={pageSize}
                totalItems={totalItems}
                pageSizeOptions={[10, 20, 50]}
                onPageChange={setPage}
                onPageSizeChange={(next) => {
                  setPageSize(next);
                  setPage(1);
                }}
                itemLabel="bản đánh giá"
              />
            ) : null}
          </section>

          {/* Right column: Full-height stretched Deoca Executive CV Rail */}
          <div className="order-1 @[900px]/page:order-2">
            <MyEvaluationProfileSidebar
              totalItems={totalItems}
              loadedCount={pageItems.length}
              waitingCount={groupCounts.waiting}
              doneCount={groupCounts.done}
              editableCount={groupCounts.editable}
              pageSize={pageSize}
              isStatsPartial={totalItems > pageSize}
              latestEvaluation={latestEvaluation}
              mascotMood={mascotMood}
              onMascotMoodChange={setMascotMood}
              onSelectEditable={() => {
                setStatusGroup("other");
                setSubStatusFilter("");
              }}
            />
          </div>
        </div>
      </div>
    </PageFrame>
  );
}
