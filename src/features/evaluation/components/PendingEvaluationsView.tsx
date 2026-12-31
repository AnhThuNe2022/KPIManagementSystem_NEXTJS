"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Banner } from "@astryxdesign/core/Banner";
import { ClipboardCheck, ClipboardList, Eye, RefreshCw, XCircle } from "lucide-react";
import {
  AppButton,
  AppForm,
  ApproverTimeCell,
  AppSelect,
  AppTextArea,
  AppTextInput,
  CompanyChip,
  DEFAULT_PAGE_SIZE,
  DataTable,
  FilterBar,
  FormDialog,
  PageFrame,
  PageHeader,
  PeriodBadgeCell,
  UserIdentityCell,
  pixel,
  proportional,
  useAppToast,
  type ActiveFilterChip,
  type SelectOption,
  type TableColumn,
} from "@/components/ds";
import { UserRoleSystem, type ReviewRole } from "@/features/auth/types";
import { formatDateTime } from "@/lib/format/formatters";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";
import { evaluationLookupApi } from "../services/evaluationLookupApi";
import { pendingEvaluationApi } from "../services/pendingEvaluationApi";
import type {
  EvaluationTypeOption,
  LookupOption,
  PendingEvaluationDto,
  PendingEvaluationFilters,
} from "../types";

type PendingRow = PendingEvaluationDto & Record<string, unknown>;

const EMPTY_FILTERS: PendingEvaluationFilters = {
  keyword: "",
  companyId: "",
  departmentId: "",
  typeId: "",
  periodId: "",
};

const SORT_OPTIONS: SelectOption[] = [
  { value: "submittedDate_desc", label: "Mới nhất" },
  { value: "submittedDate_asc", label: "Cũ nhất" },
  { value: "employee_asc", label: "Tên: A → Z" },
  { value: "employee_desc", label: "Tên: Z → A" },
];

const DEFAULT_SORT_BY = "submittedDate_desc";
const VALID_SORT_VALUES = new Set(SORT_OPTIONS.map((opt) => opt.value));

interface PendingUrlState {
  applied: PendingEvaluationFilters;
  sortBy: string;
  page: number;
  pageSize: number;
}

function parsePendingSearchParams(
  params: { get(name: string): string | null },
  hr: boolean,
): PendingUrlState {
  const keyword = (params.get("keyword") ?? "").trim();
  const companyId = (params.get("companyId") ?? "").trim();
  const departmentId = companyId ? (params.get("departmentId") ?? "").trim() : "";
  const rawPeriodId = (params.get("periodId") ?? "").trim();
  const rawTypeId = hr ? (params.get("typeId") ?? "").trim() : "";
  const typeId = hr && !rawPeriodId ? "" : rawTypeId;
  const periodId = hr && !typeId ? "" : rawPeriodId;
  const rawSortBy = (params.get("sortBy") ?? "").trim();
  const sortBy = VALID_SORT_VALUES.has(rawSortBy) ? rawSortBy : DEFAULT_SORT_BY;
  const rawPage = Number(params.get("page"));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const rawPageSize = Number(params.get("pageSize"));
  const pageSize =
    Number.isInteger(rawPageSize) && rawPageSize >= 1 && rawPageSize <= 100
      ? rawPageSize
      : DEFAULT_PAGE_SIZE;

  return {
    applied: { keyword, companyId, departmentId, typeId, periodId },
    sortBy,
    page,
    pageSize,
  };
}

function buildPendingQueryString(state: PendingUrlState): string {
  const next = new URLSearchParams();
  if (state.applied.keyword.trim()) next.set("keyword", state.applied.keyword.trim());
  if (state.applied.companyId.trim()) next.set("companyId", state.applied.companyId.trim());
  if (state.applied.companyId.trim() && state.applied.departmentId.trim()) {
    next.set("departmentId", state.applied.departmentId.trim());
  }
  if (state.applied.typeId.trim()) next.set("typeId", state.applied.typeId.trim());
  if (state.applied.periodId.trim()) next.set("periodId", state.applied.periodId.trim());
  if (state.sortBy !== DEFAULT_SORT_BY) next.set("sortBy", state.sortBy);
  if (state.page > 1) next.set("page", String(state.page));
  if (state.pageSize !== DEFAULT_PAGE_SIZE) next.set("pageSize", String(state.pageSize));
  return next.toString();
}

function rowSelectionKey(item: PendingEvaluationDto): string {
  return `${item.id}:${item.stepId}`;
}

export function PendingEvaluationsView({ level }: { level: ReviewRole }) {
  const hr = level === UserRoleSystem.HR;
  const toast = useAppToast();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const incomingQuery = searchParams.toString();

  const initialUrlStateRef = useRef<PendingUrlState | null>(null);
  if (initialUrlStateRef.current === null) {
    initialUrlStateRef.current = parsePendingSearchParams(searchParams, hr);
  }
  const initialUrlState = initialUrlStateRef.current;

  const [filters, setFilters] = useState<PendingEvaluationFilters>(() => initialUrlState.applied);
  const [applied, setApplied] = useState<PendingEvaluationFilters>(() => initialUrlState.applied);
  const [sortBy, setSortBy] = useState(() => initialUrlState.sortBy);
  const [page, setPage] = useState(() => initialUrlState.page);
  const [pageSize, setPageSize] = useState(() => initialUrlState.pageSize);
  const [revision, setRevision] = useState(0);
  const [advancedOpen, setAdvancedOpen] = useState(() =>
    Boolean(initialUrlState.applied.typeId || initialUrlState.applied.periodId),
  );

  const [companies, setCompanies] = useState<LookupOption[]>([]);
  const [departments, setDepartments] = useState<LookupOption[]>([]);
  const [deptNameById, setDeptNameById] = useState<Record<string, string>>({});
  const [periods, setPeriods] = useState<LookupOption[]>([]);
  const [evaluationTypes, setEvaluationTypes] = useState<EvaluationTypeOption[]>([]);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [deptLoading, setDeptLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);
  const [snapshot, setSnapshot] = useState<{
    key: string;
    items: PendingEvaluationDto[];
    total: number;
  } | null>(null);

  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());
  const [rejectTargets, setRejectTargets] = useState<PendingEvaluationDto[]>([]);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const currentQueryString = useMemo(
    () => buildPendingQueryString({ applied, sortBy, page, pageSize }),
    [applied, page, pageSize, sortBy],
  );
  const lastSyncedQueryRef = useRef<string>(incomingQuery);

  // Sync active filters, sort, and pagination into the URL query without triggering RSC reload.
  useEffect(() => {
    const nextUrl = currentQueryString ? `${pathname}?${currentQueryString}` : pathname;
    const browserUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== browserUrl) {
      lastSyncedQueryRef.current = currentQueryString;
      window.history.replaceState(window.history.state, "", nextUrl);
    }
  }, [currentQueryString, pathname]);

  // Re-sync state when URL changes externally (Sidebar navigation, browser Back/Forward).
  useEffect(() => {
    if (incomingQuery === lastSyncedQueryRef.current) return;
    lastSyncedQueryRef.current = incomingQuery;
    const parsed = parsePendingSearchParams(new URLSearchParams(incomingQuery), hr);
    setFilters(parsed.applied);
    setApplied(parsed.applied);
    setSortBy(parsed.sortBy);
    setPage(parsed.page);
    setPageSize(parsed.pageSize);
    setAdvancedOpen(Boolean(parsed.applied.typeId || parsed.applied.periodId));
  }, [hr, incomingQuery]);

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

  // Load departments when companyId changes (with AbortController race guard)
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
        if (!ctrl.signal.aborted) {
          setDepartments(list);
          if (list.length > 0) {
            setDeptNameById((prev) => {
              const next = { ...prev };
              for (const d of list) next[d.id] = d.name;
              return next;
            });
          }
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setDepartments([]);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setDeptLoading(false);
      });
    return () => ctrl.abort();
  }, [filters.companyId, level]);

  const requestKey = JSON.stringify({ level, page, pageSize, sortBy, applied, revision });

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    setUnauthorized(false);
    setSelectedKeys(new Set());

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
        setSnapshot({ key: requestKey, items: res.items, total: res.total });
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
  }, [applied, level, page, pageSize, requestKey, sortBy]);

  const items = useMemo(
    () => (snapshot?.key === requestKey ? snapshot.items : []),
    [requestKey, snapshot],
  );
  const totalItems = snapshot?.key === requestKey ? snapshot.total : 0;

  // HR period filtering requires typeId first and intersects with active periods
  const availablePeriods = useMemo(() => {
    if (!hr) return periods;
    if (!filters.typeId) return [];
    const selectedType = evaluationTypes.find((t) => t.id === filters.typeId);
    if (!selectedType) return [];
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
    setSortBy(DEFAULT_SORT_BY);
    setPage(1);
    setAdvancedOpen(false);
    setRevision((v) => v + 1);
  };

  const openRejectDialog = useCallback((targets: PendingEvaluationDto[]) => {
    if (targets.length === 0) return;
    setRejectTargets(targets);
    setRejectReason("");
    setRejectError(null);
  }, []);

  const handleSubmitReject = async () => {
    if (!rejectReason.trim()) {
      setRejectError("Vui lòng nhập lý do từ chối.");
      return;
    }
    setRejectError(null);
    setRejecting(true);

    const remaining: PendingEvaluationDto[] = [];
    let completed = 0;
    let firstError: string | null = null;

    for (let idx = 0; idx < rejectTargets.length; idx += 1) {
      if (!mountedRef.current) return;
      const target = rejectTargets[idx];
      try {
        await pendingEvaluationApi.rejectOne({
          id: target.id,
          stepId: target.stepId,
          level,
          comment: rejectReason,
        });
        completed += 1;
      } catch (cause) {
        if (!mountedRef.current) return;
        const isAuthError =
          cause instanceof ApiRequestError &&
          (cause.status === 401 || cause.status === 403 || cause.code === "UNAUTHORIZED");
        if (!firstError) {
          firstError = getErrorMessage(cause, "Không thể từ chối hồ sơ.");
        }
        if (isAuthError) {
          if (
            cause instanceof ApiRequestError &&
            (cause.status === 401 || cause.code === "UNAUTHORIZED")
          ) {
            setUnauthorized(true);
          }
          remaining.push(...rejectTargets.slice(idx));
          break;
        }
        remaining.push(target);
      }
    }

    if (!mountedRef.current) return;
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
    () => items.filter((item) => selectedKeys.has(rowSelectionKey(item))),
    [items, selectedKeys],
  );

  const isDirty =
    filters.keyword !== applied.keyword ||
    filters.companyId !== applied.companyId ||
    filters.departmentId !== applied.departmentId ||
    filters.typeId !== applied.typeId ||
    filters.periodId !== applied.periodId;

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
        departments.find((d) => d.id === applied.departmentId)?.name ??
        deptNameById[applied.departmentId] ??
        applied.departmentId;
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
      const name =
        periods.find((p) => p.id === applied.periodId)?.name ??
        evaluationTypes.flatMap((t) => t.periods).find((p) => p.id === applied.periodId)?.name ??
        applied.periodId;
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
  }, [applied, companies, departments, deptNameById, evaluationTypes, periods]);

  const reviewPrefix = hr ? "/hr/review" : "/manager/review";
  const reviewActionLabel = hr ? "Nhận xét" : "Đánh giá";

  const pendingReturnUrl = currentQueryString ? `${pathname}?${currentQueryString}` : pathname;
  const reviewReturnQuery = currentQueryString
    ? `?returnUrl=${encodeURIComponent(pendingReturnUrl)}`
    : "";

  const columns: TableColumn<PendingRow>[] = useMemo(
    () => [
      {
        key: "userName",
        header: "Nhân viên",
        width: proportional(0.95, { minWidth: 126 }),
        renderCell: (row) => (
          <UserIdentityCell
            name={row.userName}
            subtitle={row.sysTemCode || row.userCode || undefined}
          />
        ),
      },
      {
        key: "companyCode",
        header: "Đơn vị",
        width: proportional(1.05, { minWidth: 124 }),
        renderCell: (row) => (
          <div className="flex min-w-0 flex-col gap-0.5">
            <CompanyChip companyCode={row.companyCode} />
            {row.departmentName ? (
              <span className="truncate text-xs text-secondary" title={row.departmentName}>
                {row.departmentName}
              </span>
            ) : null}
          </div>
        ),
      },
      {
        key: "periodLabel",
        header: "Kỳ đánh giá",
        width: proportional(2.6, { minWidth: 210 }),
        renderCell: (row) => (
          <div className="flex min-w-0 max-w-full flex-col gap-1">
            <PeriodBadgeCell label={row.periodLabel} wrap />
            {row.isRejected ? (
              <div
                className="inline-flex min-w-0 max-w-full items-start gap-1.5 rounded-md border border-[var(--ribbon-red-border)] bg-[var(--ribbon-red-bg)] px-2 py-1 text-xs leading-snug text-[var(--ribbon-red-ink)]"
                title={row.reason?.trim() || "Hồ sơ bị trả lại"}
              >
                <span className="shrink-0 font-semibold">Bị trả lại</span>
                {row.reason?.trim() ? (
                  <span className="whitespace-normal [overflow-wrap:anywhere]">
                    · {row.reason.trim()}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
        ),
      },
      {
        key: "submittedDate",
        header: "Ngày gửi",
        width: pixel(136),
        renderCell: (row) => <ApproverTimeCell timestamp={formatDateTime(row.submittedDate)} />,
      },
      {
        key: "actions",
        header: "Thao tác",
        headerIcon: false,
        align: "end",
        width: pixel(172),
        renderCell: (row) => (
          <div className="flex flex-nowrap items-center justify-end gap-1">
            <AppButton
              label={reviewActionLabel}
              variant="primary"
              size="sm"
              href={`${reviewPrefix}/${row.id}/${row.stepId}${reviewReturnQuery}`}
            />
            <AppButton
              label="Từ chối"
              variant="destructive"
              size="sm"
              onClick={() => openRejectDialog([row])}
            />
          </div>
        ),
      },
    ],
    [openRejectDialog, reviewActionLabel, reviewPrefix, reviewReturnQuery],
  );

  const loginNextPath = pendingReturnUrl;

  return (
    <PageFrame maxWidth="full">
      <PageHeader
        artwork="evaluation"
        icon={<ClipboardList className="h-6 w-6" />}
        title={hr ? "Danh sách chờ nhận xét" : "Danh sách NS chờ đánh giá"}
        actions={
          <AppButton
            label="Làm mới"
            variant="secondary"
            size="md"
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
        defaultAdvancedOpen={false}
        isDirty={isDirty}
        isApplyDisabled={hrPeriodRequiredMissing && availablePeriods.length === 0}
        onApply={handleApply}
        onReset={handleReset}
        chips={activeChips}
        advancedActiveCount={(filters.typeId ? 1 : 0) + (filters.periodId ? 1 : 0)}
        primaryControls={
          <>
            <div className="w-full sm:min-w-[180px] sm:flex-[1.35_1_180px]">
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
            <div className="w-full sm:w-[168px] lg:w-[184px]">
              <AppSelect
                label="Công ty"
                options={companies.map((c) => ({ value: c.id, label: c.name }))}
                value={filters.companyId}
                onChange={(companyId) => {
                  setFilters((p) => ({ ...p, companyId, departmentId: "" }));
                  setApplied((p) => ({ ...p, companyId, departmentId: "" }));
                  setPage(1);
                }}
                placeholder="Tất cả công ty"
              />
            </div>
            <div className="w-full sm:w-[168px] lg:w-[184px]">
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
            <div className="w-full sm:w-[144px]">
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
              isDisabled={hr && !filters.typeId}
              disabledMessage={
                hr ? "Vui lòng chọn loại đánh giá trước khi lọc kỳ đánh giá" : undefined
              }
              placeholder={hr && !filters.typeId ? "Chọn loại đánh giá trước" : "Tất cả kỳ"}
              error={hrPeriodRequiredMissing ? "Cần chọn kỳ thuộc loại đánh giá đã chọn" : undefined}
            />
          </>
        }
      />

      <DataTable
        data={items as PendingRow[]}
        columns={columns}
        idKey={(row) => rowSelectionKey(row)}
        isLoading={loading}
        error={error}
        isUnauthorized={unauthorized}
        loginNextPath={loginNextPath}
        onRetry={() => setRevision((v) => v + 1)}
        emptyTitle="Không có hồ sơ đang chờ xử lý"
        emptyDescription="Tất cả hồ sơ trong bộ lọc hiện tại đã được xử lý."
        selection={{
          selectedKeys,
          onSelectedKeysChange: setSelectedKeys,
          actions: (
            <>
              {selectedItems.length === 1 ? (
                <>
                  <AppButton
                    label="Xem chi tiết"
                    variant="secondary"
                    size="sm"
                    icon={<Eye className="h-3.5 w-3.5" />}
                    href={`/evaluationDetail/${selectedItems[0].id}`}
                  />
                  <AppButton
                    label={reviewActionLabel}
                    variant="primary"
                    size="sm"
                    icon={<ClipboardCheck className="h-3.5 w-3.5" />}
                    href={`${reviewPrefix}/${selectedItems[0].id}/${selectedItems[0].stepId}${reviewReturnQuery}`}
                  />
                </>
              ) : null}
              <AppButton
                label={`Từ chối (${selectedItems.length})`}
                variant="destructive"
                size="sm"
                icon={<XCircle className="h-3.5 w-3.5" />}
                onClick={() => openRejectDialog(selectedItems)}
              />
            </>
          ),
        }}
        pagination={{
          page,
          pageSize,
          totalItems,
          onPageChange: setPage,
          onPageSizeChange: (next) => {
            setPageSize(next);
            setPage(1);
          },
          itemLabel: "hồ sơ",
        }}
      />

      {/* Reject Dialog (works for both Manager & HR, single & bulk) */}
      <FormDialog
        isOpen={rejectTargets.length > 0}
        onOpenChange={(open) => {
          if (!open) {
            setRejectTargets([]);
            setRejectReason("");
            setRejectError(null);
          }
        }}
        title={
          rejectTargets.length === 1
            ? `Từ chối hồ sơ của ${rejectTargets[0].userName || "nhân viên"}`
            : `Từ chối ${rejectTargets.length} hồ sơ đã chọn`
        }
        subtitle={`Vai trò xử lý: ${hr ? "HR" : "Quản lý"}`}
        isDirty={Boolean(rejectReason.trim())}
        isSubmitting={rejecting}
        submitLabel="Xác nhận từ chối"
        onSubmit={handleSubmitReject}
      >
        <div className="flex flex-col gap-3">
          {rejectError ? (
            <Banner status="error" title="Không thể hoàn tất từ chối" description={rejectError} />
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
