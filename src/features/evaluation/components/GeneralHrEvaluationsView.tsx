"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRightLeft,
  ClipboardCheck,
  Download,
  Eye,
  FileText,
  History,
  RefreshCw,
  Trash2,
  UserCheck,
  UserCog,
} from "lucide-react";
import {
  AppButton,
  AppIconButton,
  AppMultiSelect,
  AppPagination,
  ApproverTimeCell,
  AppSelect,
  AppTextInput,
  CompanyChip,
  ConfirmDialog,
  DataTable,
  EvaluationStatusBadge,
  ExportProgressBar,
  FilterBar,
  PageFrame,
  PageHeader,
  PeriodBadgeCell,
  RowActionMenu,
  UserIdentityCell,
  pixel,
  proportional,
  useAppToast,
  type ActiveFilterChip,
  type SelectOption,
  type TableColumn,
} from "@/components/ds";
import {
  EVALUATION_STATUS_REGISTRY,
  GENERAL_HR_FILTER_STATUS_KEYS,
  resolveEvaluationStatusGroup,
} from "@/design-system/registries";
import { companyApi } from "@/features/company/services/companyApi";
import { departmentApi } from "@/features/department/services/departmentApi";
import { formatDate } from "@/lib/format/formatters";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";
import { evaluationLookupApi } from "../services/evaluationLookupApi";
import { exportEvaluationsApi } from "../services/exportEvaluationsApi";
import { generalHrEvaluationApi, type ReviewerOption } from "../services/generalHrEvaluationApi";
import type {
  EvaluationTypeOption,
  GeneralHrEvaluationDto,
  GeneralHrFilters,
  LookupOption,
} from "../types";
import {
  ChangeEvaluationStatusDialog,
  EvaluationApproversDialog,
  EvaluationHistoryDialog,
} from "./GeneralHrEvaluationDialogs";
import { ManageEvaluationStepsDialog } from "./ManageEvaluationStepsDialog";

const INITIAL_FILTERS: GeneralHrFilters = {
  keyword: "",
  companyId: "",
  departmentId: "",
  reviewerId: "",
  typeId: "",
  periodId: "",
  statuses: [],
};

const STATUS_FILTER_OPTIONS: SelectOption[] = GENERAL_HR_FILTER_STATUS_KEYS.map((key) => ({
  value: key,
  label: EVALUATION_STATUS_REGISTRY[key].label,
}));

function filtersEqual(a: GeneralHrFilters, b: GeneralHrFilters): boolean {
  return (
    a.keyword.trim() === b.keyword.trim() &&
    a.companyId === b.companyId &&
    a.departmentId === b.departmentId &&
    a.reviewerId === b.reviewerId &&
    a.typeId === b.typeId &&
    a.periodId === b.periodId &&
    a.statuses.length === b.statuses.length &&
    a.statuses.every((s, idx) => s === b.statuses[idx])
  );
}

function EmployeeCell({ row }: { row: GeneralHrEvaluationDto }) {
  const email = row.email?.trim();
  const at = email?.lastIndexOf("@") ?? -1;

  return (
    <div className="min-w-0 [overflow-wrap:anywhere] [&_.ds-avatar-grad]:self-start [&_.text-sm]:text-balance">
      <UserIdentityCell name={row.name} code={row.systemCode} />
      {email && (
        <div className="mt-0.5 pl-10.5 text-xs text-secondary">
          {at > 0 ? <>{email.slice(0, at)}<wbr />{email.slice(at)}</> : email}
        </div>
      )}
    </div>
  );
}

function SubmissionCell({ row }: { row: GeneralHrEvaluationDto }) {
  const date = formatDate(row.submitDate, "");
  return (
    <div className="flex min-w-0 flex-col items-start gap-1.5 [&_.ds-status-ribbon-label]:whitespace-normal">
      <EvaluationStatusBadge status={row.status} />
      <ApproverTimeCell timestamp={date ? `Nộp ${date}` : "—"} />
    </div>
  );
}

export function GeneralHrEvaluationsView() {
  const showToast = useAppToast();

  const [draft, setDraft] = useState<GeneralHrFilters>(INITIAL_FILTERS);
  const [applied, setApplied] = useState<GeneralHrFilters>(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [items, setItems] = useState<GeneralHrEvaluationDto[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  // Lookups
  const [companies, setCompanies] = useState<LookupOption[]>([]);
  const [departments, setDepartments] = useState<LookupOption[]>([]);
  const [deptNameById, setDeptNameById] = useState<Record<string, string>>({});
  const [reviewers, setReviewers] = useState<ReviewerOption[]>([]);
  const [types, setTypes] = useState<EvaluationTypeOption[]>([]);
  const [fallbackPeriods, setFallbackPeriods] = useState<LookupOption[]>([]);

  // Action dialogs
  const [historyTarget, setHistoryTarget] = useState<GeneralHrEvaluationDto | null>(null);
  const [approversTarget, setApproversTarget] = useState<GeneralHrEvaluationDto | null>(null);
  const [changeStatusTarget, setChangeStatusTarget] = useState<GeneralHrEvaluationDto | null>(null);
  const [manageStepsTarget, setManageStepsTarget] = useState<GeneralHrEvaluationDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GeneralHrEvaluationDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Export progress
  const [exportState, setExportState] = useState<{ active: boolean; progress: number; label: string }>({
    active: false,
    progress: 0,
    label: "",
  });
  const exportCtrlRef = useRef<AbortController | null>(null);
  const dismissExportError = useRef<(() => void) | null>(null);
  const exportResetTimerRef = useRef<number | null>(null);
  const fetchCtrlRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      dismissExportError.current?.();
      dismissExportError.current = null;
    };
  }, [applied]);

  useEffect(() => {
    return () => {
      exportCtrlRef.current?.abort();
      if (exportResetTimerRef.current !== null) {
        window.clearTimeout(exportResetTimerRef.current);
      }
    };
  }, []);

  const isDirty = !filtersEqual(draft, applied);

  // Initial lookups
  useEffect(() => {
    const ctrl = new AbortController();
    Promise.allSettled([
      companyApi.getForHrCompile(ctrl.signal),
      generalHrEvaluationApi.getReviewers(ctrl.signal),
      evaluationLookupApi.getTypes(ctrl.signal),
      evaluationLookupApi.getPeriods(ctrl.signal),
    ]).then(([companyRes, reviewerRes, typeRes, periodRes]) => {
      if (ctrl.signal.aborted) return;
      setCompanies(
        companyRes.status === "fulfilled"
          ? companyRes.value.map((c) => ({ id: String(c.id), name: c.companyName }))
          : [],
      );
      setReviewers(reviewerRes.status === "fulfilled" ? reviewerRes.value : []);
      setTypes(typeRes.status === "fulfilled" ? typeRes.value : []);
      setFallbackPeriods(periodRes.status === "fulfilled" ? periodRes.value : []);
      const failed = [companyRes, reviewerRes, typeRes, periodRes].find(
        (res) => res.status === "rejected" && !isAbortError(res.reason),
      );
      if (failed?.status === "rejected") {
        showToast(
          "error",
          getErrorMessage(failed.reason, "Chưa tải đủ dữ liệu bộ lọc. Vui lòng thử làm mới."),
        );
      }
    });
    return () => ctrl.abort();
  }, [showToast]);

  // Cascading departments when companyId changes
  useEffect(() => {
    if (!draft.companyId) {
      setDepartments([]);
      return;
    }
    const ctrl = new AbortController();
    departmentApi
      .getAll(draft.companyId, { byScope: true, signal: ctrl.signal })
      .then((list) => {
        if (!ctrl.signal.aborted) {
          const mapped = list.map((d) => ({ id: String(d.id), name: d.name }));
          setDepartments(mapped);
          if (mapped.length > 0) {
            setDeptNameById((prev) => {
              const next = { ...prev };
              for (const d of mapped) next[d.id] = d.name;
              return next;
            });
          }
        }
      })
      .catch((err) => {
        if (!isAbortError(err) && !ctrl.signal.aborted) setDepartments([]);
      });
    return () => ctrl.abort();
  }, [draft.companyId]);

  const periodOptions = useMemo<SelectOption[]>(() => {
    if (draft.typeId) {
      const matched = types.find((t) => t.id === draft.typeId);
      if (matched && matched.periods.length > 0) {
        return matched.periods.map((p) => ({ value: p.id, label: p.name }));
      }
    }
    return fallbackPeriods.map((p) => ({ value: p.id, label: p.name }));
  }, [draft.typeId, fallbackPeriods, types]);

  // Main paged fetch
  const loadData = useCallback(async () => {
    fetchCtrlRef.current?.abort();
    const ctrl = new AbortController();
    fetchCtrlRef.current = ctrl;
    setIsLoading(true);
    setError(null);
    setIsUnauthorized(false);

    try {
      const res = await generalHrEvaluationApi.getPaged({
        page,
        pageSize,
        filters: applied,
        signal: ctrl.signal,
      });
      if (ctrl.signal.aborted) return;
      const lastPage = Math.max(1, Math.ceil(res.total / pageSize));
      if (page > lastPage) {
        setPage(lastPage);
        return;
      }
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      if (isAbortError(err) || ctrl.signal.aborted) return;
      setError(getErrorMessage(err, "Không thể tải danh sách bản đánh giá toàn hệ thống."));
      setIsUnauthorized(err instanceof ApiRequestError && err.status === 401);
    } finally {
      if (!ctrl.signal.aborted) setIsLoading(false);
    }
  }, [applied, page, pageSize]);

  useEffect(() => {
    void loadData();
    return () => fetchCtrlRef.current?.abort();
  }, [loadData, reloadTick]);

  const handleApply = () => {
    setPage(1);
    setApplied({ ...draft, statuses: [...draft.statuses] });
  };

  const handleReset = () => {
    setDraft(INITIAL_FILTERS);
    setApplied(INITIAL_FILTERS);
    setPage(1);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await generalHrEvaluationApi.remove(deleteTarget.id);
      showToast("success", "Đã xóa bản đánh giá thành công.");
      setDeleteTarget(null);
      setReloadTick((t) => t + 1);
    } catch (err) {
      showToast("error", getErrorMessage(err, "Không thể xóa bản đánh giá."));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExportExcel = async () => {
    if (exportState.active) return;
    dismissExportError.current?.();
    dismissExportError.current = null;
    const ctrl = new AbortController();
    exportCtrlRef.current = ctrl;
    setExportState({
      active: true,
      progress: 10,
      label: "Đang tải dữ liệu theo bộ lọc...",
    });

    try {
      const EXPORT_PAGE_SIZE = 200;
      const MAX_EXPORT_PAGES = 500;
      const allItems: GeneralHrEvaluationDto[] = [];
      const seenIds = new Set<number>();
      let currentPage = 1;
      let expectedTotal = total;

      while (currentPage <= MAX_EXPORT_PAGES) {
        if (ctrl.signal.aborted) return;
        const pageData = await generalHrEvaluationApi.getPaged({
          page: currentPage,
          pageSize: EXPORT_PAGE_SIZE,
          filters: applied,
          signal: ctrl.signal,
        });
        if (ctrl.signal.aborted) return;

        expectedTotal = pageData.total;
        if (pageData.items.length === 0) break;

        let added = 0;
        for (const item of pageData.items) {
          if (!seenIds.has(item.id)) {
            seenIds.add(item.id);
            allItems.push(item);
            added += 1;
          }
        }
        if (added === 0) break;

        const progress =
          expectedTotal > 0
            ? Math.min(65, Math.max(15, Math.round((allItems.length / expectedTotal) * 65)))
            : 65;
        setExportState({
          active: true,
          progress,
          label:
            expectedTotal > 0
              ? `Đang tải dữ liệu (${allItems.length}/${expectedTotal} hồ sơ)...`
              : `Đang tải dữ liệu (${allItems.length} hồ sơ)...`,
        });

        if (allItems.length >= expectedTotal) break;
        currentPage += 1;
      }

      if (ctrl.signal.aborted) return;
      if (allItems.length === 0) {
        showToast("warning", "Thử đổi kỳ đánh giá hoặc công ty.", {
          title: "Không có bản đánh giá để xuất Excel",
        });
        setExportState({ active: false, progress: 0, label: "" });
        return;
      }

      setExportState({
        active: true,
        progress: 75,
        label: `Đang tạo tệp Excel (${allItems.length} hồ sơ)...`,
      });
      const filename = await exportEvaluationsApi.downloadListExcel(allItems, ctrl.signal);
      if (ctrl.signal.aborted) return;

      setExportState({ active: true, progress: 100, label: `Đã tải xuống ${filename}` });
      showToast("success", filename, { title: "Đã xuất tệp Excel" });
      if (exportResetTimerRef.current !== null) {
        window.clearTimeout(exportResetTimerRef.current);
      }
      exportResetTimerRef.current = window.setTimeout(() => {
        exportResetTimerRef.current = null;
        setExportState({ active: false, progress: 0, label: "" });
      }, 1500);
    } catch (err) {
      if (isAbortError(err)) {
        showToast("info", "Đã hủy xuất tệp Excel.");
      } else {
        dismissExportError.current = showToast("error", getErrorMessage(err, "Vui lòng thử lại sau."), {
          title: "Chưa xuất được tệp Excel",
          uniqueID: "hr-evaluations-export-error",
          onRetry: () => {
            if (!ctrl.signal.aborted && exportCtrlRef.current === ctrl) void handleExportExcel();
          },
        });
      }
      setExportState({ active: false, progress: 0, label: "" });
    }
  };

  const advancedActiveCount = useMemo(() => {
    let count = 0;
    if (applied.departmentId) count++;
    if (applied.reviewerId) count++;
    if (applied.typeId) count++;
    if (applied.periodId) count++;
    return count;
  }, [applied]);

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (applied.keyword.trim()) {
      chips.push({
        key: "keyword",
        label: `Từ khóa: ${applied.keyword.trim()}`,
        onRemove: () => {
          setDraft((p) => ({ ...p, keyword: "" }));
          setApplied((p) => ({ ...p, keyword: "" }));
          setPage(1);
        },
      });
    }
    if (applied.companyId) {
      const name = companies.find((c) => c.id === applied.companyId)?.name ?? applied.companyId;
      chips.push({
        key: "companyId",
        label: `Công ty: ${name}`,
        onRemove: () => {
          setDraft((p) => ({ ...p, companyId: "", departmentId: "" }));
          setApplied((p) => ({ ...p, companyId: "", departmentId: "" }));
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
        key: "departmentId",
        label: `Phòng ban: ${name}`,
        onRemove: () => {
          setDraft((p) => ({ ...p, departmentId: "" }));
          setApplied((p) => ({ ...p, departmentId: "" }));
          setPage(1);
        },
      });
    }
    if (applied.reviewerId) {
      const name = reviewers.find((r) => r.id === applied.reviewerId)?.fullName ?? applied.reviewerId;
      chips.push({
        key: "reviewerId",
        label: `Người duyệt: ${name}`,
        onRemove: () => {
          setDraft((p) => ({ ...p, reviewerId: "" }));
          setApplied((p) => ({ ...p, reviewerId: "" }));
          setPage(1);
        },
      });
    }
    if (applied.typeId) {
      const name = types.find((t) => t.id === applied.typeId)?.name ?? applied.typeId;
      chips.push({
        key: "typeId",
        label: `Loại: ${name}`,
        onRemove: () => {
          setDraft((p) => ({ ...p, typeId: "", periodId: "" }));
          setApplied((p) => ({ ...p, typeId: "", periodId: "" }));
          setPage(1);
        },
      });
    }
    if (applied.periodId) {
      const name =
        periodOptions.find((p) => p.value === applied.periodId)?.label ??
        fallbackPeriods.find((p) => p.id === applied.periodId)?.name ??
        types.flatMap((t) => t.periods).find((p) => p.id === applied.periodId)?.name ??
        applied.periodId;
      chips.push({
        key: "periodId",
        label: `Kỳ: ${name}`,
        onRemove: () => {
          setDraft((p) => ({ ...p, periodId: "" }));
          setApplied((p) => ({ ...p, periodId: "" }));
          setPage(1);
        },
      });
    }
    if (applied.statuses.length > 0) {
      chips.push({
        key: "statuses",
        label: `Trạng thái (${applied.statuses.length})`,
        onRemove: () => {
          setDraft((p) => ({ ...p, statuses: [] }));
          setApplied((p) => ({ ...p, statuses: [] }));
          setPage(1);
        },
      });
    }
    return chips;
  }, [applied, companies, departments, deptNameById, fallbackPeriods, periodOptions, reviewers, types]);

  const buildRowMenuItems = useCallback(
    (row: GeneralHrEvaluationDto) => [
      {
        id: "change-status",
        label: "Chuyển trạng thái",
        icon: <ArrowRightLeft className="h-4 w-4" />,
        onClick: () => setChangeStatusTarget(row),
      },
      {
        id: "manage-steps",
        label: "Chọn người đánh giá từng trạng thái",
        icon: <UserCog className="h-4 w-4" />,
        onClick: () => setManageStepsTarget(row),
      },
      {
        id: "delete",
        label: "Xóa bản đánh giá",
        icon: <Trash2 className="h-4 w-4" />,
        variant: "destructive" as const,
        onClick: () => setDeleteTarget(row),
      },
    ],
    [],
  );

  const renderTableActions = useCallback(
    (row: GeneralHrEvaluationDto) => {
      const isDone = resolveEvaluationStatusGroup(row.status) === "done";
      return (
        <div className="grid shrink-0 grid-cols-[auto_32px_32px_32px] items-center justify-items-center gap-1">
          <AppButton
            label="Xem"
            variant="primary"
            size="sm"
            icon={<Eye className="h-3.5 w-3.5" />}
            href={`/evaluationDetail/${row.id}`}
          />
          <AppIconButton
            label="Quá trình phê duyệt"
            tooltip="Quá trình phê duyệt"
            icon={<History className="h-4 w-4" />}
            onClick={() => setHistoryTarget(row)}
          />
          {!isDone ? (
            <AppIconButton
              label="Người đang duyệt"
              tooltip="Người đang duyệt"
              icon={<UserCheck className="h-4 w-4" />}
              onClick={() => setApproversTarget(row)}
            />
          ) : (
            <span className="inline-block h-8 w-8" aria-hidden="true" />
          )}
          <RowActionMenu
            label={`Thao tác hồ sơ ${row.name ?? row.id}`}
            items={buildRowMenuItems(row)}
          />
        </div>
      );
    },
    [buildRowMenuItems],
  );

  const renderCardActions = useCallback(
    (row: GeneralHrEvaluationDto) => {
      const isDone = resolveEvaluationStatusGroup(row.status) === "done";
      return (
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <AppButton
            label="Xem"
            variant="primary"
            size="sm"
            icon={<Eye className="h-3.5 w-3.5" />}
            href={`/evaluationDetail/${row.id}`}
          />
          <AppButton
            label="Quá trình"
            variant="secondary"
            size="sm"
            icon={<History className="h-3.5 w-3.5" />}
            onClick={() => setHistoryTarget(row)}
          />
          {!isDone ? (
            <AppButton
              label="Người duyệt"
              variant="secondary"
              size="sm"
              icon={<UserCheck className="h-3.5 w-3.5" />}
              onClick={() => setApproversTarget(row)}
            />
          ) : null}
          <RowActionMenu
            label={`Thao tác hồ sơ ${row.name ?? row.id}`}
            items={buildRowMenuItems(row)}
          />
        </div>
      );
    },
    [buildRowMenuItems],
  );

  const columns = useMemo<TableColumn<GeneralHrEvaluationDto>[]>(
    () => [
      {
        key: "employee",
        header: "Nhân viên",
        width: proportional(1.2, { minWidth: 175 }),
        renderCell: (row) => <EmployeeCell row={row} />,
      },
      {
        key: "companyDept",
        header: "Đơn vị",
        width: proportional(0.85, { minWidth: 120 }),
        renderCell: (row) => (
          <div className="flex min-w-0 flex-col gap-0.5">
            <CompanyChip companyCode={row.companyCode} />
            <span className="text-pretty [overflow-wrap:anywhere] text-xs leading-snug text-secondary">
              {row.departmentName || "—"}
            </span>
          </div>
        ),
      },
      {
        key: "period",
        header: "Kỳ đánh giá",
        width: proportional(1.55, { minWidth: 220 }),
        renderCell: (row) => (
          <span className="block text-pretty [overflow-wrap:anywhere] text-sm font-semibold leading-snug text-primary">
            {row.period?.trim() || "—"}
          </span>
        ),
      },
      {
        key: "template",
        header: "Biểu mẫu",
        width: proportional(1.1, { minWidth: 156 }),
        renderCell: (row) => (
          <span className="block text-pretty [overflow-wrap:anywhere] text-sm font-medium leading-snug text-primary">
            {row.templateName?.trim() || "—"}
          </span>
        ),
      },
      {
        key: "manager",
        header: "Quản lý",
        width: proportional(0.75, { minWidth: 112 }),
        renderCell: (row) => (
          <span className="block text-balance [overflow-wrap:anywhere] text-sm font-medium leading-snug text-primary">
            {row.strDirectManager || "—"}
          </span>
        ),
      },
      {
        key: "status",
        header: "Trạng thái",
        width: pixel(180),
        renderCell: (row) => <SubmissionCell row={row} />,
      },
      {
        key: "actions",
        header: "Thao tác",
        headerIcon: false,
        width: pixel(204),
        align: "end",
        renderCell: renderTableActions,
      },
    ],
    [renderTableActions],
  );

  const hasRows = !isLoading && !error && items.length > 0;

  return (
    <PageFrame>
      <PageHeader
        artwork="evaluation"
        icon={<ClipboardCheck className="h-6 w-6" />}
        title="Danh sách đánh giá toàn hệ thống"
        actions={
          <>
            <AppButton
              label="Xuất Excel"
              variant="secondary"
              size="md"
              icon={<Download className="h-4 w-4" />}
              isLoading={exportState.active}
              isDisabled={exportState.active || total === 0}
              onClick={handleExportExcel}
            />
            <AppButton
              label="Làm mới"
              variant="secondary"
              size="md"
              icon={<RefreshCw className="h-4 w-4" />}
              onClick={() => setReloadTick((t) => t + 1)}
            />
          </>
        }
      />

      {exportState.active ? (
        <ExportProgressBar
          label={exportState.label}
          value={exportState.progress}
          onCancel={() => exportCtrlRef.current?.abort()}
        />
      ) : null}

      <FilterBar
        defaultAdvancedOpen={false}
        primaryControls={
          <>
            <div className="w-full sm:min-w-[200px] sm:flex-[1.35_1_220px]">
              <AppTextInput
                label="Tìm kiếm"
                value={draft.keyword}
                onChange={(keyword) => setDraft((p) => ({ ...p, keyword }))}
                placeholder="Tên, email, mã nhân viên..."
                startIcon="search"
                hasClear
                onEnter={handleApply}
              />
            </div>
            <div className="w-full sm:min-w-[180px] sm:flex-[1_1_200px]">
              <AppSelect
                label="Công ty"
                value={draft.companyId}
                onChange={(companyId) => {
                  setDraft((p) => ({ ...p, companyId, departmentId: "" }));
                  setApplied((p) => ({ ...p, companyId, departmentId: "" }));
                  setPage(1);
                }}
                options={companies.map((c) => ({ value: c.id, label: c.name }))}
                placeholder="Tất cả công ty"
              />
            </div>
            <div className="w-full sm:min-w-[200px] sm:flex-[1.1_1_220px]">
              <AppMultiSelect
                label="Trạng thái"
                value={draft.statuses}
                onChange={(statuses) => setDraft((p) => ({ ...p, statuses }))}
                options={STATUS_FILTER_OPTIONS}
                placeholder={`Tất cả trạng thái (${STATUS_FILTER_OPTIONS.length})`}
              />
            </div>
          </>
        }
        advancedControls={
          <>
            <AppSelect
              label="Phòng ban"
              value={draft.departmentId}
              onChange={(departmentId) => setDraft((p) => ({ ...p, departmentId }))}
              options={departments.map((d) => ({ value: d.id, label: d.name }))}
              placeholder={draft.companyId ? "Tất cả phòng ban" : "Chọn công ty trước"}
              isDisabled={!draft.companyId}
              disabledMessage="Chọn công ty trước để lọc phòng ban"
            />
            <AppSelect
              label="Người duyệt"
              value={draft.reviewerId}
              onChange={(reviewerId) => setDraft((p) => ({ ...p, reviewerId }))}
              options={reviewers.map((r) => ({
                value: r.id,
                label: r.systemCode ? `${r.fullName} (${r.systemCode})` : r.fullName,
              }))}
              placeholder="Tất cả người duyệt"
            />
            <AppSelect
              label="Loại đánh giá"
              value={draft.typeId}
              onChange={(typeId) => setDraft((p) => ({ ...p, typeId, periodId: "" }))}
              options={types.map((t) => ({ value: t.id, label: t.name }))}
              placeholder="Tất cả loại đánh giá"
            />
            <AppSelect
              label="Kỳ đánh giá"
              value={draft.periodId}
              onChange={(periodId) => setDraft((p) => ({ ...p, periodId }))}
              options={periodOptions}
              placeholder="Tất cả kỳ đánh giá"
            />
          </>
        }
        advancedActiveCount={advancedActiveCount}
        chips={activeChips}
        onApply={handleApply}
        onReset={handleReset}
        isDirty={isDirty}
      />

      <div className="ds-eval-list-table @container/list min-w-0">
        <div className={hasRows ? "hidden @[1100px]/list:block" : "block"}>
          <DataTable
            data={items}
            columns={columns}
            idKey={(row) => String(row.id)}
            isLoading={isLoading}
            error={error}
            isUnauthorized={isUnauthorized}
            loginNextPath="/admin/evaluationList"
            onRetry={() => setReloadTick((t) => t + 1)}
            toolbar={
              <>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-primary">Danh sách hồ sơ</span>
                  <span className="ds-count-pill">
                    {isLoading ? "…" : total.toLocaleString("vi-VN")}
                  </span>
                </div>
                {total > 0 ? (
                  <span className="text-xs tabular-nums text-secondary">
                    Trang <strong className="font-semibold text-primary">{page}</strong> /{" "}
                    {Math.max(1, Math.ceil(total / pageSize))}
                  </span>
                ) : null}
              </>
            }
            emptyTitle="Chưa có bản đánh giá nào"
            emptyDescription="Không có hồ sơ nào phù hợp với tiêu chí lọc hiện tại."
            pagination={{
              page,
              pageSize,
              totalItems: total,
              onPageChange: setPage,
              onPageSizeChange: (nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              },
              itemLabel: "hồ sơ",
            }}
          />
        </div>

        {hasRows && (
          <div className="ds-fade-in flex flex-col gap-3 @[1100px]/list:hidden">
            {items.map((row) => (
              <article
                key={row.id}
                className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4 [overflow-wrap:anywhere]"
              >
                <div className="flex items-start justify-between gap-2">
                  <EmployeeCell row={row} />
                  <span className="ds-timeline-pill shrink-0 font-mono text-xs">#{row.id}</span>
                </div>
                <div className="grid gap-3 border-y border-border py-3 @[560px]/list:grid-cols-2">
                  <div className="flex min-w-0 flex-col gap-1">
                    <CompanyChip companyCode={row.companyCode} />
                    <span className="text-xs text-secondary">{row.departmentName || "—"}</span>
                    <span className="flex flex-wrap gap-x-1 text-xs text-secondary">
                      Quản lý <strong className="font-semibold text-primary">{row.strDirectManager || "—"}</strong>
                    </span>
                  </div>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <PeriodBadgeCell label={row.period} />
                    <span className="text-xs font-medium text-secondary">
                      Biểu mẫu: <strong className="font-semibold text-primary">{row.templateName?.trim() || "—"}</strong>
                    </span>
                    <SubmissionCell row={row} />
                  </div>
                </div>
                {renderCardActions(row)}
              </article>
            ))}
            <AppPagination
              page={page}
              pageSize={pageSize}
              totalItems={total}
              onPageChange={setPage}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
              itemLabel="hồ sơ"
            />
          </div>
        )}
      </div>

      <EvaluationHistoryDialog
        evaluation={historyTarget}
        onClose={() => setHistoryTarget(null)}
        onOpenApprovers={(row) => {
          setHistoryTarget(null);
          setApproversTarget(row);
        }}
      />
      <EvaluationApproversDialog
        evaluation={approversTarget}
        onClose={() => setApproversTarget(null)}
        onOpenHistory={(row) => {
          setApproversTarget(null);
          setHistoryTarget(row);
        }}
      />
      <ChangeEvaluationStatusDialog
        evaluation={changeStatusTarget}
        onClose={() => setChangeStatusTarget(null)}
        onSuccess={() => setReloadTick((t) => t + 1)}
      />
      <ManageEvaluationStepsDialog
        evaluation={manageStepsTarget}
        onClose={() => setManageStepsTarget(null)}
        onSuccess={() => setReloadTick((t) => t + 1)}
      />
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Xóa bản đánh giá?"
        description={
          deleteTarget ? (
            <div className="flex flex-col gap-3">
              <span>
                Hồ sơ sẽ bị xóa khỏi danh sách. Kiểm tra thông tin trước khi xác nhận.
              </span>
              <div className="ds-form-section flex flex-col gap-2 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary">
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    Bản đánh giá #{deleteTarget.id}
                  </span>
                  <EvaluationStatusBadge status={deleteTarget.status} compact />
                </div>
                <UserIdentityCell
                  name={deleteTarget.name}
                  companyCode={deleteTarget.companyCode}
                  code={deleteTarget.systemCode}
                  department={deleteTarget.departmentName}
                />
                <div className="border-t border-border pt-2 text-xs">
                  <div className="font-semibold text-primary">
                    {deleteTarget.period || "Chưa có kỳ đánh giá"}
                  </div>
                  <div className="text-secondary">
                    {deleteTarget.templateName || "Chưa có tên bản đánh giá"}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            ""
          )
        }
        cancelLabel="Giữ lại hồ sơ"
        confirmLabel="Xác nhận xóa"
        confirmVariant="destructive"
        isLoading={isDeleting}
        onConfirm={handleDeleteConfirm}
      />
    </PageFrame>
  );
}
