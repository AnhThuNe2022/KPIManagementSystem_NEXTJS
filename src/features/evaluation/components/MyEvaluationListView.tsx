"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
      className="ds-eval-list-shell overflow-hidden"
      aria-busy="true"
      aria-label="Đang tải danh sách bản đánh giá"
    >
      <div className="ds-eval-list-head flex items-center justify-between px-5 py-3">
        <Skeleton width={160} height={16} index={0} />
        <Skeleton width={96} height={14} index={1} />
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              <Skeleton width={40} height={40} radius={3} index={idx * 3} />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Skeleton width="66%" height={18} index={idx * 3 + 1} />
                <Skeleton width="48%" height={14} index={idx * 3 + 2} />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Skeleton width={132} height={26} radius="rounded" index={idx * 3 + 1} />
              <Skeleton width={82} height={36} index={idx * 3 + 2} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MyEvaluationListView() {
  const router = useRouter();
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

  const [statusGroup, setStatusGroup] = useState("all");
  const [search, setSearch] = useState("");
  const [mascotMood, setMascotMood] = useState<MascotMood>("idle");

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
    const counts = { all: pageItems.length, waiting: 0, done: 0, other: 0, editable: 0 };
    for (const item of pageItems) {
      const group = resolveEvaluationStatusGroup(item.status);
      if (group === "waiting") counts.waiting += 1;
      else if (group === "done") counts.done += 1;
      else counts.other += 1;

      if (isEditableEvaluationStatus(item.status)) {
        counts.editable += 1;
      }
    }
    return counts;
  }, [pageItems]);

  const filteredItems = useMemo<EvaluationDto[]>(() => {
    const needle = normalizeVietnamese(search);
    return pageItems.filter((item) => {
      const group = resolveEvaluationStatusGroup(item.status);
      if (statusGroup === "waiting" && group !== "waiting") return false;
      if (statusGroup === "done" && group !== "done") return false;
      if (statusGroup === "other" && (group === "waiting" || group === "done")) return false;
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
  }, [pageItems, search, statusGroup]);

  const hasActiveFilter = statusGroup !== "all" || search.trim().length > 0;
  const isInitialLoading = loading && snapshot === null;

  return (
    <PageFrame maxWidth="full">
      {/* Balanced 2-column executive workspace: PageHeader + List (left) | Full-height Deoca CV Sidebar starting flush at top (right) */}
      <div className="@container/page w-full">
        <div className="grid grid-cols-1 items-start gap-5 @[1000px]/page:grid-cols-[minmax(0,1fr)_316px] @[1000px]/page:items-stretch @[1280px]/page:grid-cols-[minmax(0,1fr)_340px]">
          {/* Left column: Deoca PageHeader + Filter toolbar + Unified elevated evaluation list + Pagination */}
          <section
            aria-label="Danh sách bản đánh giá của tôi"
            className="@container/list order-2 flex min-w-0 flex-col gap-4 @[1000px]/page:order-1"
          >
            <PageHeader
              artwork="personal"
              eyebrow="Hồ sơ cá nhân"
              title="Đánh giá của tôi"
              description="Theo dõi tiến trình tự đánh giá KPI và trạng thái phê duyệt các kỳ của bạn."
              icon={<ClipboardCheck className="h-5 w-5" />}
              actions={
                <div
                  onMouseEnter={() => setMascotMood("refresh")}
                  onMouseLeave={() => setMascotMood("idle")}
                >
                  <AppButton
                    label="Làm mới"
                    variant="secondary"
                    size="sm"
                    icon={<RefreshCw className="h-4 w-4" />}
                    isLoading={loading && snapshot !== null}
                    onClick={() => setRevision((v) => v + 1)}
                  />
                </div>
              }
            />

            <div className="ds-eval-toolbar flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <StatusFilterTabs
                label="Nhóm trạng thái"
                value={statusGroup}
                onChange={setStatusGroup}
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
                    label: "Cần sửa / Nháp",
                    count: groupCounts.other,
                    tone: "neutral",
                  },
                ]}
              />
              <div
                className="w-full @[820px]/list:w-64"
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

            {error ? (
              <div className="ds-eval-list-shell p-4">
                <InlineErrorBanner
                  message={error}
                  isUnauthorized={unauthorized}
                  loginNextPath="/my-evaluation"
                  onRetry={() => setRevision((v) => v + 1)}
                />
              </div>
            ) : isInitialLoading ? (
              <EvaluationListSkeleton count={Math.min(pageSize, 5)} />
            ) : filteredItems.length === 0 ? (
              <div className="ds-eval-list-shell flex flex-1 items-center justify-center px-4 py-10">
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
              <div className="ds-eval-list-shell flex flex-col overflow-hidden ds-fade-in">
                {/* Subtle unified list header bar */}
                <div className="ds-eval-list-head flex items-center justify-between gap-3 px-5 py-3 text-xs font-semibold text-secondary">
                  <span className="inline-flex items-center gap-2">
                    <ClipboardCheck className="h-4 w-4 text-accent" aria-hidden="true" />
                    <span className="text-primary">Bản đánh giá cá nhân</span>
                    <TagBadge label={String(filteredItems.length)} tone="neutral" />
                  </span>
                  <span className="hidden @[640px]/list:inline">Trạng thái & Thao tác</span>
                </div>

                {/* Cohesive divided rows with Deoca status-tinted icon tiles */}
                <ul className="divide-y divide-border">
                  {filteredItems.map((row) => {
                    const title = row.templateName?.trim() || `Phiếu đánh giá #${row.id}`;
                    const editable = isEditableEvaluationStatus(row.status);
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
                        className="ds-eval-list-row flex flex-col gap-3 px-5 py-4 @[680px]/list:flex-row @[680px]/list:items-center @[680px]/list:justify-between"
                      >
                        <div className="flex min-w-0 flex-1 items-start gap-3.5">
                          <span
                            className="ds-eval-row-icon mt-0.5"
                            data-tone={visual.tone}
                            aria-hidden="true"
                          >
                            {visual.icon}
                          </span>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                              <Link
                                href={`/evaluationDetail/${row.id}`}
                                onMouseEnter={() => setMascotMood("surprised")}
                                onMouseLeave={() => setMascotMood(rowHoverMood)}
                                className="truncate text-[15px] font-bold leading-snug text-primary ds-interactive hover:text-accent"
                                title={title}
                              >
                                {title}
                              </Link>
                              {row.period?.trim() ? (
                                <span className="ds-eval-period-chip">
                                  <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  <span>{row.period.trim()}</span>
                                </span>
                              ) : null}
                            </div>

                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-secondary">
                              {row.departmentName ? (
                                <span
                                  className="inline-flex min-w-0 items-center gap-1.5"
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
                                  className="inline-flex min-w-0 items-center gap-1.5"
                                  title={`Quản lý trực tiếp: ${row.strDirectManager}`}
                                >
                                  <UserCheck
                                    className="h-3.5 w-3.5 shrink-0 opacity-75"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">QL: {row.strDirectManager}</span>
                                </span>
                              ) : null}

                              <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <Clock className="ds-clock-icon h-3.5 w-3.5" aria-hidden="true" />
                                <span>
                                  {submittedText === "—" ? "Chưa nộp" : `Nộp ${submittedText}`}
                                </span>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 pl-[54px] @[680px]/list:flex-nowrap @[680px]/list:justify-end @[680px]/list:pl-0">
                          <EvaluationStatusBadge status={row.status} />

                          <div className="flex shrink-0 flex-nowrap items-center gap-2">
                            {/* Preserve exact legacy routes */}
                            <div
                              onMouseEnter={() => setMascotMood("surprised")}
                              onMouseLeave={() => setMascotMood(rowHoverMood)}
                            >
                              <AppButton
                                label="Xem"
                                variant="secondary"
                                size="sm"
                                icon={<Eye className="h-3.5 w-3.5" />}
                                onClick={() => router.push(`/evaluationDetail/${row.id}`)}
                              />
                            </div>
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
                                  onClick={() =>
                                    router.push(
                                      `/kpievaluation/${row.evalPeriodTemplateId ?? row.id}`,
                                    )
                                  }
                                />
                              </div>
                            ) : null}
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
          <div className="order-1 @[1000px]/page:order-2">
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
              onSelectEditable={() => setStatusGroup("other")}
            />
          </div>
        </div>
      </div>
    </PageFrame>
  );
}
