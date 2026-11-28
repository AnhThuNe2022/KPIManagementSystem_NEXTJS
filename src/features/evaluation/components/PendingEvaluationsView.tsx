"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { ClipboardList, RefreshCw } from "lucide-react";
import {
  AppButton,
  AppForm,
  AppPagination,
  AppSelect,
  AppTextArea,
  AppTextInput,
  DetailDialog,
  FilterBar,
  FormDialog,
  InlineErrorBanner,
  PageFrame,
  PageHeader,
  useAppToast,
  type ActiveFilterChip,
  type SelectOption,
} from "@/components/ds";
import { UserRoleSystem, type ReviewRole } from "@/features/auth/types";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";
import { evaluationLookupApi } from "../services/evaluationLookupApi";
import { pendingEvaluationApi } from "../services/pendingEvaluationApi";
import type {
  EvaluationTypeOption,
  LookupOption,
  PendingEvaluationDto,
  PendingEvaluationFilters,
} from "../types";
import { MyEvaluationMascotAvatar } from "./MyEvaluationMascotAvatar";
import { PendingQueueList, rowSelectionKey } from "./PendingQueueList";
import { PendingReviewDetailPane } from "./PendingReviewDetailPane";

const EMPTY_FILTERS: PendingEvaluationFilters = {
  keyword: "",
  companyId: "",
  departmentId: "",
  typeId: "",
  periodId: "",
};

const SORT_OPTIONS: SelectOption[] = [
  { value: "submittedDate_desc", label: "Ngày nộp: Mới nhất" },
  { value: "submittedDate_asc", label: "Ngày nộp: Cũ nhất" },
  { value: "employee_asc", label: "Nhân viên: A → Z" },
  { value: "employee_desc", label: "Nhân viên: Z → A" },
];

function QueueSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5 @[980px]/pending:grid-cols-[minmax(340px,38%)_minmax(0,1fr)]">
      <div className="ds-inbox-panel overflow-hidden">
        <div className="ds-eval-list-head flex items-center justify-between px-4 py-3">
          <Skeleton width={132} height={18} index={0} />
          <Skeleton width={64} height={18} index={1} />
        </div>
        <div className="divide-y divide-border">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="flex items-start gap-3 px-4 py-3.5">
              <Skeleton width={36} height={36} radius="rounded" index={idx * 2} />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Skeleton width="72%" height={16} index={idx * 2 + 1} />
                <Skeleton width="54%" height={12} index={idx * 2 + 2} />
                <Skeleton width="42%" height={18} radius="rounded" index={idx * 2 + 2} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="ds-inbox-panel hidden flex-col gap-5 p-5 @[980px]/pending:flex">
        <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <Skeleton width={42} height={42} radius="rounded" index={0} />
            <div className="flex flex-col gap-2">
              <Skeleton width={180} height={18} index={1} />
              <Skeleton width={140} height={13} index={2} />
            </div>
          </div>
          <Skeleton width={120} height={26} radius="rounded" index={2} />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Skeleton width="100%" height={76} radius={3} index={0} />
          <Skeleton width="100%" height={76} radius={3} index={1} />
          <Skeleton width="100%" height={76} radius={3} index={2} />
        </div>
        <Skeleton width="100%" height={160} radius={3} index={1} />
      </div>
    </div>
  );
}

export function PendingEvaluationsView({ level }: { level: ReviewRole }) {
  const hr = level === UserRoleSystem.HR;
  const toast = useAppToast();

  const [filters, setFilters] = useState<PendingEvaluationFilters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<PendingEvaluationFilters>(EMPTY_FILTERS);
  const [sortBy, setSortBy] = useState("submittedDate_desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [revision, setRevision] = useState(0);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const [companies, setCompanies] = useState<LookupOption[]>([]);
  const [departments, setDepartments] = useState<LookupOption[]>([]);
  const [periods, setPeriods] = useState<LookupOption[]>([]);
  const [evaluationTypes, setEvaluationTypes] = useState<EvaluationTypeOption[]>([]);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [deptLoading, setDeptLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);
  const [snapshot, setSnapshot] = useState<{
    items: PendingEvaluationDto[];
    total: number;
  } | null>(null);

  // Split inbox state (tracks real container width so DetailDialog portal NEVER opens on desktop)
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const [isSplitMode, setIsSplitMode] = useState(true);
  const [queueFilter, setQueueFilter] = useState<"all" | "rejected">("all");
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [mobileDetailKey, setMobileDetailKey] = useState<string | null>(null);

  useEffect(() => {
    const el = workspaceRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const sync = () => {
      const wide = el.clientWidth >= 980;
      setIsSplitMode(wide);
      if (wide) setMobileDetailKey(null);
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Multi-select bulk reject state
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());
  const [rejectTargets, setRejectTargets] = useState<PendingEvaluationDto[]>([]);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);

  // Load companies, periods, and (HR only) types
  useEffect(() => {
    const ctrl = new AbortController();
    setLookupError(null);
    Promise.allSettled([
      evaluationLookupApi.getCompanies(level, ctrl.signal),
      evaluationLookupApi.getPeriods(ctrl.signal),
      hr ? evaluationLookupApi.getTypes(ctrl.signal) : Promise.resolve([]),
    ]).then(([compRes, periodRes, typeRes]) => {
      if (ctrl.signal.aborted) return;
      setCompanies(compRes.status === "fulfilled" ? compRes.value : []);
      setPeriods(periodRes.status === "fulfilled" ? periodRes.value : []);
      setEvaluationTypes(typeRes.status === "fulfilled" ? typeRes.value : []);
      const failed = [compRes, periodRes, typeRes].find((r) => r.status === "rejected");
      if (failed && failed.status === "rejected" && !isAbortError(failed.reason)) {
        setLookupError(getErrorMessage(failed.reason, "Chưa tải được đầy đủ bộ lọc."));
      }
    });
    return () => ctrl.abort();
  }, [hr, level]);

  // Load departments when companyId changes
  useEffect(() => {
    if (!filters.companyId) {
      setDepartments([]);
      setDeptLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setDeptLoading(true);
    evaluationLookupApi
      .getDepartments(filters.companyId, level, ctrl.signal)
      .then((list) => {
        if (!ctrl.signal.aborted) setDepartments(list);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setDepartments([]);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setDeptLoading(false);
      });
    return () => ctrl.abort();
  }, [filters.companyId, level]);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    setUnauthorized(false);

    pendingEvaluationApi
      .get({
        page,
        pageSize,
        level,
        filters: applied,
        sortBy,
        signal: ctrl.signal,
      })
      .then((res) => {
        if (ctrl.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(res.total / pageSize));
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setSelectedKeys(new Set());
        setSnapshot({ items: res.items, total: res.total });
      })
      .catch((cause) => {
        if (isAbortError(cause)) return;
        setUnauthorized(cause instanceof ApiRequestError && cause.status === 401);
        setError(getErrorMessage(cause, "Không tải được danh sách hồ sơ chờ duyệt."));
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });

    return () => ctrl.abort();
  }, [applied, level, page, pageSize, revision, sortBy]);

  const items = useMemo(() => snapshot?.items ?? [], [snapshot]);
  const totalItems = snapshot?.total ?? 0;

  const rejectedCount = useMemo(
    () => items.filter((item) => item.isRejected).length,
    [items],
  );

  // Reset queueFilter back to "all" if no rejected items exist on current page
  useEffect(() => {
    if (queueFilter === "rejected" && rejectedCount === 0) {
      setQueueFilter("all");
    }
  }, [queueFilter, rejectedCount]);

  const visibleItems = useMemo(
    () => (queueFilter === "rejected" ? items.filter((item) => item.isRejected) : items),
    [items, queueFilter],
  );

  // Keep active selection valid whenever visible list updates
  useEffect(() => {
    if (visibleItems.length === 0) {
      setActiveKey(null);
      setMobileDetailKey(null);
      return;
    }
    setActiveKey((prev) =>
      prev && visibleItems.some((item) => rowSelectionKey(item) === prev)
        ? prev
        : rowSelectionKey(visibleItems[0]),
    );
  }, [visibleItems]);

  const activeIndex = useMemo(() => {
    if (!activeKey) return -1;
    return visibleItems.findIndex((item) => rowSelectionKey(item) === activeKey);
  }, [activeKey, visibleItems]);

  const activeItem = activeIndex >= 0 ? visibleItems[activeIndex] : visibleItems[0] ?? null;

  const mobileDetailItem = useMemo(() => {
    if (!mobileDetailKey) return null;
    return visibleItems.find((item) => rowSelectionKey(item) === mobileDetailKey) ?? null;
  }, [mobileDetailKey, visibleItems]);

  // Keyboard J / K navigation across queue when not typing in an input or inside a modal
  useEffect(() => {
    if (visibleItems.length <= 1 || rejectTargets.length > 0 || Boolean(mobileDetailItem)) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === "j" || event.key === "J") {
        if (activeIndex < visibleItems.length - 1) {
          event.preventDefault();
          setActiveKey(rowSelectionKey(visibleItems[activeIndex + 1]));
        }
      } else if (event.key === "k" || event.key === "K") {
        if (activeIndex > 0) {
          event.preventDefault();
          setActiveKey(rowSelectionKey(visibleItems[activeIndex - 1]));
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeIndex, mobileDetailItem, rejectTargets.length, visibleItems]);

  // HR period filtering intersected with active periods when typeId chosen
  const availablePeriods = useMemo(() => {
    if (!hr || !filters.typeId) return periods;
    const selectedType = evaluationTypes.find((t) => t.id === filters.typeId);
    if (!selectedType) return periods;
    const activeIds = new Set(periods.map((p) => p.id));
    return selectedType.periods.filter((p) => activeIds.has(p.id));
  }, [evaluationTypes, filters.typeId, hr, periods]);

  const hrPeriodRequiredMissing = hr && Boolean(filters.typeId) && !filters.periodId;

  const handleApply = () => {
    if (hrPeriodRequiredMissing) {
      setAdvancedOpen(true);
      toast("warning", "Vui lòng chọn Kỳ đánh giá khi đã chọn Loại đánh giá.");
      return;
    }
    setPage(1);
    setApplied({ ...filters });
  };

  const handleReset = () => {
    setFilters(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setQueueFilter("all");
    setPage(1);
    setRevision((v) => v + 1);
  };

  // Single inline reject from the right Review Dossier pane
  const handleInlineRejectOne = async (target: PendingEvaluationDto, comment: string) => {
    await pendingEvaluationApi.rejectOne({
      id: target.id,
      stepId: target.stepId,
      level,
      comment,
    });
    toast("success", `Đã từ chối hồ sơ của ${target.userName || "nhân viên"}.`);
    setMobileDetailKey(null);
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      next.delete(rowSelectionKey(target));
      return next;
    });
    setRevision((v) => v + 1);
  };

  // Bulk reject dialog (both Manager & HR)
  const openBulkRejectDialog = (targets: PendingEvaluationDto[]) => {
    if (targets.length === 0) return;
    setRejectTargets(targets);
    setRejectReason("");
    setRejectError(null);
  };

  const handleSubmitBulkReject = async () => {
    if (!rejectReason.trim()) {
      setRejectError("Vui lòng nhập lý do từ chối.");
      return;
    }
    setRejectError(null);
    setRejecting(true);

    const remaining: PendingEvaluationDto[] = [];
    let completed = 0;
    let firstError: string | null = null;

    for (const target of rejectTargets) {
      try {
        await pendingEvaluationApi.rejectOne({
          id: target.id,
          stepId: target.stepId,
          level,
          comment: rejectReason,
        });
        completed += 1;
      } catch (cause) {
        remaining.push(target);
        if (!firstError) {
          firstError = getErrorMessage(cause, "Không thể từ chối hồ sơ.");
        }
      }
    }

    setRejecting(false);

    if (completed > 0) {
      setRevision((v) => v + 1);
      setSelectedKeys(new Set());
    }

    if (remaining.length === 0) {
      toast("success", `Đã từ chối ${completed} hồ sơ thành công.`);
      setRejectTargets([]);
      setRejectReason("");
    } else {
      setRejectTargets(remaining);
      setRejectError(
        `Đã xử lý ${completed}/${completed + remaining.length} hồ sơ. Còn ${remaining.length} hồ sơ lỗi: ${firstError ?? "Vui lòng thử lại."}`,
      );
    }
  };

  const selectedItems = useMemo(
    () => visibleItems.filter((item) => selectedKeys.has(rowSelectionKey(item))),
    [selectedKeys, visibleItems],
  );

  const allVisibleSelected =
    visibleItems.length > 0 && selectedItems.length === visibleItems.length;
  const someVisibleSelected =
    selectedItems.length > 0 && selectedItems.length < visibleItems.length;

  const toggleSelectAll = (checked: boolean) => {
    if (!checked) {
      setSelectedKeys(new Set());
      return;
    }
    setSelectedKeys(new Set(visibleItems.map(rowSelectionKey)));
  };

  const toggleSelectOne = (key: string, checked: boolean) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
  };

  const isDirty =
    filters.keyword !== applied.keyword ||
    filters.companyId !== applied.companyId ||
    filters.departmentId !== applied.departmentId ||
    filters.typeId !== applied.typeId ||
    filters.periodId !== applied.periodId;
  const hasAppliedFilters = Boolean(
    applied.keyword || applied.companyId || applied.departmentId || applied.typeId || applied.periodId,
  );

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (applied.keyword) {
      chips.push({
        key: "kw",
        label: `Từ khóa: ${applied.keyword}`,
        onRemove: () => {
          const next = { ...applied, keyword: "" };
          setFilters(next);
          setApplied(next);
          setPage(1);
        },
      });
    }
    if (applied.companyId) {
      const name = companies.find((c) => c.id === applied.companyId)?.name ?? applied.companyId;
      chips.push({
        key: "company",
        label: `Công ty: ${name}`,
        onRemove: () => {
          const next = { ...applied, companyId: "", departmentId: "" };
          setFilters(next);
          setApplied(next);
          setPage(1);
        },
      });
    }
    if (applied.departmentId) {
      const name =
        departments.find((d) => d.id === applied.departmentId)?.name ?? applied.departmentId;
      chips.push({
        key: "dept",
        label: `Phòng ban: ${name}`,
        onRemove: () => {
          const next = { ...applied, departmentId: "" };
          setFilters(next);
          setApplied(next);
          setPage(1);
        },
      });
    }
    if (applied.periodId) {
      const name = periods.find((p) => p.id === applied.periodId)?.name ?? applied.periodId;
      chips.push({
        key: "period",
        label: `Kỳ: ${name}`,
        onRemove: () => {
          const next = { ...applied, typeId: "", periodId: "" };
          setFilters(next);
          setApplied(next);
          setPage(1);
        },
      });
    }
    return chips;
  }, [applied, companies, departments, periods]);

  const loginNextPath = hr ? "/hr/pending" : "/manager/pending";
  const isInitialLoading = loading && snapshot === null;

  return (
    <PageFrame maxWidth="full">
      <PageHeader
        artwork="evaluation"
        icon={<ClipboardList className="h-5 w-5" />}
        eyebrow={hr ? "Nhân sự rà soát" : "Đánh giá nhân sự"}
        title={hr ? "Danh sách chờ nhận xét" : "Danh sách NS chờ đánh giá"}
        description={
          hr
            ? "Chọn từng hồ sơ ở cột trái để xem nhanh lịch sử phê duyệt và xử lý ngay bên phải."
            : "Rà soát hàng chờ đánh giá theo kiểu hộp thư — bấm chọn nhân sự để xem tiến trình và xử lý trực tiếp."
        }
        actions={
          <AppButton
            label="Làm mới"
            variant="secondary"
            size="sm"
            icon={<RefreshCw className="h-4 w-4" />}
            isLoading={loading && snapshot !== null}
            onClick={() => setRevision((v) => v + 1)}
          />
        }
      />

      {lookupError ? (
        <Banner status="warning" title="Cảnh báo bộ lọc" description={lookupError} />
      ) : null}

      <FilterBar
        advancedOpen={advancedOpen}
        onAdvancedOpenChange={setAdvancedOpen}
        isDirty={isDirty}
        isApplyDisabled={hrPeriodRequiredMissing && availablePeriods.length === 0}
        onApply={handleApply}
        onReset={handleReset}
        chips={activeChips}
        advancedActiveCount={(filters.typeId ? 1 : 0) + (filters.periodId ? 1 : 0)}
        primaryControls={
          <>
            <div className="min-w-[220px] flex-1">
              <AppTextInput
                label="Tìm kiếm"
                type="search"
                startIcon="search"
                placeholder="Tên nhân viên, mã HT, phòng ban..."
                value={filters.keyword}
                onChange={(v) => setFilters((p) => ({ ...p, keyword: v }))}
                onEnter={handleApply}
                maxLength={200}
                hasClear
              />
            </div>
            <div className="w-full sm:w-48">
              <AppSelect
                label="Công ty"
                options={companies.map((c) => ({ value: c.id, label: c.name }))}
                value={filters.companyId}
                onChange={(v) => setFilters((p) => ({ ...p, companyId: v, departmentId: "" }))}
                placeholder="Tất cả công ty"
              />
            </div>
            <div className="w-full sm:w-48">
              <AppSelect
                label="Phòng ban"
                options={departments.map((d) => ({ value: d.id, label: d.name }))}
                value={filters.departmentId}
                onChange={(v) => setFilters((p) => ({ ...p, departmentId: v }))}
                isDisabled={!filters.companyId || deptLoading}
                disabledMessage="Chọn công ty trước"
                placeholder={deptLoading ? "Đang tải..." : "Tất cả phòng ban"}
              />
            </div>
            <div className="w-full sm:w-44">
              <AppSelect
                label="Sắp xếp"
                options={SORT_OPTIONS}
                value={sortBy}
                onChange={(v) => {
                  setSortBy(v || "submittedDate_desc");
                  setPage(1);
                }}
                hasClear={false}
                hasSearch={false}
              />
            </div>
          </>
        }
        advancedControls={
          <>
            {hr ? (
              <AppSelect
                label="Loại đánh giá"
                options={evaluationTypes.map((t) => ({ value: t.id, label: t.name }))}
                value={filters.typeId}
                onChange={(v) => setFilters((p) => ({ ...p, typeId: v, periodId: "" }))}
                placeholder="Tất cả loại"
              />
            ) : null}
            <AppSelect
              label="Kỳ đánh giá"
              options={availablePeriods.map((p) => ({ value: p.id, label: p.name }))}
              value={filters.periodId}
              onChange={(v) => setFilters((p) => ({ ...p, periodId: v }))}
              isRequired={hr && Boolean(filters.typeId)}
              placeholder="Tất cả kỳ"
              error={
                hrPeriodRequiredMissing ? "Cần chọn kỳ thuộc loại đánh giá đã chọn" : undefined
              }
            />
          </>
        }
      />

      {/* 2-Column Split Review Station */}
      <div ref={workspaceRef} className="@container/pending w-full">
        {error ? (
          <div className="ds-inbox-panel p-5">
            <InlineErrorBanner
              message={error}
              isUnauthorized={unauthorized}
              loginNextPath={loginNextPath}
              onRetry={() => setRevision((v) => v + 1)}
            />
          </div>
        ) : isInitialLoading ? (
          <QueueSkeleton />
        ) : visibleItems.length === 0 ? (
          /* Clean Inbox Zero / Empty Filter State featuring our friendly Yeti */
          <div className="ds-inbox-panel flex flex-col items-center justify-center gap-4 px-6 py-12 text-center ds-fade-in">
            <MyEvaluationMascotAvatar
              mood={hasAppliedFilters ? "curious" : "happy"}
              size={96}
            />
            <div className="max-w-md">
              <h3 className="text-base font-bold text-primary">
                {hasAppliedFilters
                  ? "Không tìm thấy hồ sơ khớp bộ lọc"
                  : "Tuyệt vời! Đã xử lý sạch hàng chờ"}
              </h3>
              <p className="mt-1 text-sm text-secondary">
                {hasAppliedFilters
                  ? "Thử điều chỉnh từ khóa, công ty hoặc kỳ đánh giá để xem các hồ sơ khác."
                  : hr
                    ? "Hiện không còn hồ sơ KPI nào đang chờ phòng Nhân sự rà soát."
                    : "Hiện không còn hồ sơ KPI nào đang chờ bạn đánh giá."}
              </p>
            </div>
            {hasAppliedFilters ? (
              <AppButton
                label="Xóa bộ lọc"
                variant="secondary"
                size="sm"
                onClick={handleReset}
              />
            ) : null}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 items-start gap-5 @[980px]/pending:grid-cols-[minmax(340px,38%)_minmax(0,1fr)] @[1280px]/pending:grid-cols-[420px_minmax(0,1fr)]">
              {/* LEFT PANE: Scrollable Approval Queue */}
              <PendingQueueList
                items={visibleItems}
                totalItems={totalItems}
                rejectedCount={rejectedCount}
                queueFilter={queueFilter}
                onQueueFilterChange={setQueueFilter}
                activeItem={activeItem}
                selectedKeys={selectedKeys}
                allVisibleSelected={allVisibleSelected}
                someVisibleSelected={someVisibleSelected}
                onToggleSelectAll={toggleSelectAll}
                onToggleSelectOne={toggleSelectOne}
                onClearSelection={() => setSelectedKeys(new Set())}
                onBulkReject={() => openBulkRejectDialog(selectedItems)}
                onSelectItem={(key) => {
                  setActiveKey(key);
                  if (!isSplitMode) setMobileDetailKey(key);
                }}
              />

              {/* RIGHT PANE: Always-Open Review Dossier (Desktop >=980px) */}
              <section
                aria-label="Chi tiết hồ sơ đang chọn"
                className="hidden min-w-0 @[980px]/pending:block @[980px]/pending:h-[min(calc(100dvh-220px),680px)]"
              >
                {activeItem ? (
                  <PendingReviewDetailPane
                    item={activeItem}
                    level={level}
                    currentIndex={Math.max(0, activeIndex)}
                    totalInList={visibleItems.length}
                    hasPrev={activeIndex > 0}
                    hasNext={activeIndex >= 0 && activeIndex < visibleItems.length - 1}
                    onPrev={() => {
                      if (activeIndex > 0) {
                        setActiveKey(rowSelectionKey(visibleItems[activeIndex - 1]));
                      }
                    }}
                    onNext={() => {
                      if (activeIndex < visibleItems.length - 1) {
                        setActiveKey(rowSelectionKey(visibleItems[activeIndex + 1]));
                      }
                    }}
                    onRejectConfirm={handleInlineRejectOne}
                  />
                ) : null}
              </section>
            </div>

            {totalItems > 0 || page > 1 ? (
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
                itemLabel="hồ sơ"
              />
            ) : null}
          </div>
        )}
      </div>

      {/* Narrow / Mobile Fallback Dialog (<980px container width only) */}
      <DetailDialog
        isOpen={!isSplitMode && Boolean(mobileDetailItem)}
        onOpenChange={(open) => {
          if (!open) setMobileDetailKey(null);
        }}
        title={mobileDetailItem?.userName || "Chi tiết hồ sơ chờ duyệt"}
        subtitle={mobileDetailItem?.periodLabel || undefined}
      >
        {mobileDetailItem ? (
          <PendingReviewDetailPane
            item={mobileDetailItem}
            level={level}
            currentIndex={Math.max(0, activeIndex)}
            totalInList={visibleItems.length}
            hasPrev={activeIndex > 0}
            hasNext={activeIndex >= 0 && activeIndex < visibleItems.length - 1}
            onPrev={() => {
              if (activeIndex > 0) {
                const prevKey = rowSelectionKey(visibleItems[activeIndex - 1]);
                setActiveKey(prevKey);
                setMobileDetailKey(prevKey);
              }
            }}
            onNext={() => {
              if (activeIndex < visibleItems.length - 1) {
                const nextKey = rowSelectionKey(visibleItems[activeIndex + 1]);
                setActiveKey(nextKey);
                setMobileDetailKey(nextKey);
              }
            }}
            onRejectConfirm={handleInlineRejectOne}
            embeddedInDialog
          />
        ) : null}
      </DetailDialog>

      {/* Bulk Reject FormDialog (when rejecting multiple checked items at once) */}
      <FormDialog
        isOpen={rejectTargets.length > 0}
        onOpenChange={(open) => {
          if (!open) {
            setRejectTargets([]);
            setRejectReason("");
            setRejectError(null);
          }
        }}
        title={`Từ chối ${rejectTargets.length} hồ sơ đã chọn`}
        subtitle={`Vai trò xử lý: ${hr ? "HR" : "Quản lý"}`}
        isDirty={Boolean(rejectReason.trim())}
        isSubmitting={rejecting}
        submitLabel="Xác nhận từ chối"
        onSubmit={handleSubmitBulkReject}
      >
        <div className="flex flex-col gap-3">
          {rejectError ? (
            <Banner
              status="error"
              title="Không thể hoàn tất từ chối"
              description={rejectError}
            />
          ) : null}
          <AppForm>
            <AppTextArea
              label="Lý do từ chối"
              value={rejectReason}
              onChange={(v) => {
                setRejectReason(v);
                if (rejectError) setRejectError(null);
              }}
              placeholder="Nhập rõ nội dung cần nhân viên bổ sung hoặc chỉnh sửa..."
              rows={4}
              isRequired
            />
          </AppForm>
        </div>
      </FormDialog>
    </PageFrame>
  );
}
