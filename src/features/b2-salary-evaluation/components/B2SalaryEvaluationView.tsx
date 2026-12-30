"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  Columns3,
  Download,
  FileArchive,
  FileBarChart2,
  FileSpreadsheet,
  Layers,
  RefreshCw,
  Rows3,
  Upload,
} from "lucide-react";
import {
  AppButton,
  AppDropdownButton,
  AppSelect,
  AppTextInput,
  FilterBar,
  InlineErrorBanner,
  PageFrame,
  PageHeader,
  useAppToast,
  type ActiveFilterChip,
  type DataTablePaginationConfig,
  type SelectOption,
} from "@/components/ds";
import { companyApi } from "@/features/company/services/companyApi";
import { departmentApi } from "@/features/department/services/departmentApi";
import type { LookupOption } from "@/features/evaluation/types";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";
import { b2SalaryApi } from "../services/b2SalaryApi";
import type { B2SalaryEvaluationRow, B2SalaryFilters, B2ViewMode } from "../types";
import {
  B2_MONTH_NUMBERS,
  buildB2YearOptions,
  getMonthEntry,
  hasAnyMonthScore,
  readNumericExtra,
} from "../utils/b2Formatters";
import {
  B2ColumnVisibilityControl,
  createDefaultVisibleColumns,
  type B2ToggleableColumnKey,
} from "./B2ColumnVisibilityControl";
import { B2SummaryExportDialog, B2ZipExportDialog } from "./B2ExportDialogs";
import { B2HorizontalMatrixView } from "./B2HorizontalMatrixView";
import { B2ImportView } from "./B2ImportView";
import { B2MonthlyListView } from "./B2MonthlyListView";
import { B2ScoreEditDialog } from "./B2ScoreEditDialog";
import { B2SummaryMetricsStrip, type B2SummaryMetricsData } from "./B2SummaryMetricsStrip";
import { B2VerticalListView } from "./B2VerticalListView";

const DEFAULT_YEAR = new Date().getFullYear();

const INITIAL_FILTERS: B2SalaryFilters = {
  year: DEFAULT_YEAR,
  companyId: "",
  departmentId: "",
  keyword: "",
};

export function B2SalaryEvaluationView() {
  const showToast = useAppToast();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const fetchCtrlRef = useRef<AbortController | null>(null);

  const [draft, setDraft] = useState<B2SalaryFilters>(INITIAL_FILTERS);
  const [applied, setApplied] = useState<B2SalaryFilters>(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [reloadTick, setReloadTick] = useState(0);

  const [viewMode, setViewMode] = useState<B2ViewMode>("horizontal");
  const [selectedMonth, setSelectedMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [visibleColumns, setVisibleColumns] = useState<Set<B2ToggleableColumnKey>>(
    createDefaultVisibleColumns,
  );
  const activeMonth = viewMode === "monthly" ? selectedMonth : undefined;

  const [companies, setCompanies] = useState<LookupOption[]>([]);
  const [departments, setDepartments] = useState<LookupOption[]>([]);
  const [companiesLoading, setCompaniesLoading] = useState(true);
  const [departmentsLoading, setDepartmentsLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [items, setItems] = useState<B2SalaryEvaluationRow[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isUnauthorized, setIsUnauthorized] = useState(false);

  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isSummaryExportOpen, setIsSummaryExportOpen] = useState(false);
  const [isZipExportOpen, setIsZipExportOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<{
    row: B2SalaryEvaluationRow;
    month: number;
  } | null>(null);

  const yearOptions = useMemo(() => buildB2YearOptions(DEFAULT_YEAR), []);

  // 1. Load scoped companies (ByUnitHRCompile — matches BE B2 scoping for both admin and HR)
  useEffect(() => {
    const ctrl = new AbortController();
    setCompaniesLoading(true);
    setLookupError(null);
    companyApi
      .getForHrCompile(ctrl.signal)
      .then((list) => {
        if (!ctrl.signal.aborted) {
          setCompanies(list.map((c) => ({ id: String(c.id), name: c.companyName })));
        }
      })
      .catch((cause) => {
        if (!isAbortError(cause) && !ctrl.signal.aborted) {
          setLookupError(getErrorMessage(cause, "Chưa tải được danh sách công ty."));
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setCompaniesLoading(false);
      });
    return () => ctrl.abort();
  }, [reloadTick]);

  // 2. Load active departments for selected company
  useEffect(() => {
    if (!draft.companyId) {
      setDepartments([]);
      setDepartmentsLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setDepartmentsLoading(true);
    departmentApi
      .getAll(draft.companyId, { byScope: true, signal: ctrl.signal })
      .then((rows) => {
        if (!ctrl.signal.aborted) {
          setDepartments(
            rows
              .filter((d) => d.isActive)
              .map((d) => ({ id: String(d.id), name: d.name })),
          );
        }
      })
      .catch((cause) => {
        if (!isAbortError(cause) && !ctrl.signal.aborted) {
          setDepartments([]);
          setLookupError((prev) => prev ?? getErrorMessage(cause, "Chưa tải được danh sách phòng ban."));
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setDepartmentsLoading(false);
      });
    return () => ctrl.abort();
  }, [draft.companyId]);

  // 3. Load paged B2 salary evaluations
  const loadList = useCallback(async () => {
    fetchCtrlRef.current?.abort();
    const ctrl = new AbortController();
    fetchCtrlRef.current = ctrl;
    setIsLoading(true);
    setError(null);
    setIsUnauthorized(false);

    try {
      const res = await b2SalaryApi.list(applied, page, pageSize, ctrl.signal, activeMonth);
      if (ctrl.signal.aborted) return;
      const lastPage = Math.max(1, Math.ceil(res.total / pageSize));
      if (page > lastPage && res.total > 0) {
        setPage(lastPage);
        return;
      }
      setItems(res.items);
      setTotal(res.total);
    } catch (cause) {
      if (isAbortError(cause) || ctrl.signal.aborted) return;
      setError(getErrorMessage(cause, "Chưa tải được danh sách đánh giá lương P2."));
      setIsUnauthorized(cause instanceof ApiRequestError && cause.status === 401);
    } finally {
      if (!ctrl.signal.aborted) setIsLoading(false);
    }
  }, [activeMonth, applied, page, pageSize]);

  useEffect(() => {
    void loadList();
    return () => fetchCtrlRef.current?.abort();
  }, [loadList, reloadTick]);

  const companyOptions = useMemo<SelectOption[]>(
    () => companies.map((c) => ({ value: c.id, label: c.name })),
    [companies],
  );
  const departmentOptions = useMemo<SelectOption[]>(
    () => departments.map((d) => ({ value: d.id, label: d.name })),
    [departments],
  );

  const isFilterDirty =
    draft.year !== applied.year ||
    draft.companyId !== applied.companyId ||
    draft.departmentId !== applied.departmentId ||
    draft.keyword.trim() !== applied.keyword.trim();

  const hasActiveFilters = Boolean(
    applied.year !== DEFAULT_YEAR ||
      applied.companyId ||
      applied.departmentId ||
      applied.keyword.trim() ||
      draft.year !== DEFAULT_YEAR ||
      draft.companyId ||
      draft.departmentId ||
      draft.keyword.trim(),
  );

  const handleApplyFilters = () => {
    const normalized: B2SalaryFilters = {
      ...draft,
      keyword: draft.keyword.trim(),
    };
    setDraft(normalized);
    setApplied(normalized);
    setPage(1);
  };

  const handleResetFilters = () => {
    setDraft(INITIAL_FILTERS);
    setApplied(INITIAL_FILTERS);
    setPage(1);
  };

  const handleExportExcel = async () => {
    if (isExportingExcel) return;
    setIsExportingExcel(true);
    try {
      const filename = await b2SalaryApi.exportTableExcel(applied, page, pageSize);
      showToast("success", `Đã tải xuống ${filename}.`);
    } catch (cause) {
      showToast("error", getErrorMessage(cause, "Không thể xuất file Excel lương P2."));
    } finally {
      setIsExportingExcel(false);
    }
  };

  // Metrics across the full year (or active month in monthly mode) on current page
  const summaryMetrics = useMemo<B2SummaryMetricsData>(() => {
    let scoredRows = 0;
    let scoreSum = 0;
    let scoreCount = 0;
    let proposedSum = 0;
    const monthScoredCounts = Array<number>(12).fill(0);
    const monthsToScan = activeMonth ? [activeMonth] : B2_MONTH_NUMBERS;

    for (const row of items) {
      if (activeMonth) {
        const entry = getMonthEntry(row, activeMonth);
        if (entry.totalScore !== null && entry.totalScore !== undefined) scoredRows += 1;
      } else if (hasAnyMonthScore(row)) {
        scoredRows += 1;
      }
      for (const month of monthsToScan) {
        const entry = getMonthEntry(row, month);
        if (entry.totalScore !== null && entry.totalScore !== undefined) {
          scoreSum += entry.totalScore;
          scoreCount += 1;
          monthScoredCounts[month - 1] += 1;
        }
        const proposed = readNumericExtra(entry.extraData, "p2_proposed_amount");
        if (proposed !== null) proposedSum += proposed;
      }
    }

    const unscoredRows = Math.max(0, items.length - scoredRows);
    const avgScore = scoreCount > 0 ? Math.round((scoreSum / scoreCount) * 100) / 100 : null;
    const monthlyProgress = B2_MONTH_NUMBERS.map((month) => {
      const scored = monthScoredCounts[month - 1];
      const pct = items.length > 0 ? Math.round((scored / items.length) * 100) : 0;
      return { month, scored, total: items.length, pct };
    });

    return {
      total,
      pageCount: items.length,
      scoredRows,
      unscoredRows,
      avgScore,
      proposedSum,
      monthlyProgress,
    };
  }, [activeMonth, items, total]);

  const appliedCompanyLabel = useMemo(
    () => companies.find((c) => c.id === applied.companyId)?.name,
    [applied.companyId, companies],
  );
  const appliedDepartmentLabel = useMemo(
    () => departments.find((d) => d.id === applied.departmentId)?.name,
    [applied.departmentId, departments],
  );

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (applied.year !== DEFAULT_YEAR) {
      chips.push({
        key: "year",
        label: `Năm: ${applied.year}`,
        onRemove: () => {
          setDraft((p) => ({ ...p, year: DEFAULT_YEAR }));
          setApplied((p) => ({ ...p, year: DEFAULT_YEAR }));
          setPage(1);
        },
      });
    }
    if (applied.companyId) {
      chips.push({
        key: "companyId",
        label: `Công ty: ${appliedCompanyLabel ?? `#${applied.companyId}`}`,
        onRemove: () => {
          setDraft((p) => ({ ...p, companyId: "", departmentId: "" }));
          setApplied((p) => ({ ...p, companyId: "", departmentId: "" }));
          setPage(1);
        },
      });
    }
    if (applied.departmentId) {
      chips.push({
        key: "departmentId",
        label: `Phòng ban: ${appliedDepartmentLabel ?? `#${applied.departmentId}`}`,
        onRemove: () => {
          setDraft((p) => ({ ...p, departmentId: "" }));
          setApplied((p) => ({ ...p, departmentId: "" }));
          setPage(1);
        },
      });
    }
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
    return chips;
  }, [applied, appliedCompanyLabel, appliedDepartmentLabel]);

  const openEditDialog = useCallback((row: B2SalaryEvaluationRow, month: number) => {
    setEditTarget({ row, month });
  }, []);

  const handleToggleColumn = useCallback((key: B2ToggleableColumnKey) => {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const paginationConfig = useMemo<DataTablePaginationConfig>(
    () => ({
      page,
      pageSize,
      totalItems: total,
      onPageChange: setPage,
      onPageSizeChange: (nextSize) => {
        setPageSize(Math.min(100, nextSize));
        setPage(1);
      },
      itemLabel: "nhân sự",
    }),
    [page, pageSize, total],
  );

  const renderToolbarContent = (extraControls?: React.ReactNode) => (
    <div className="flex min-h-[56px] w-full flex-wrap items-center justify-between gap-2.5 sm:flex-nowrap">
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label="Chế độ hiển thị lương P2"
          className="inline-flex shrink-0 items-center rounded-xl border border-border bg-muted/60 p-0.5"
        >
          {(
            [
              {
                value: "horizontal",
                label: "Hiển thị hàng ngang (12 tháng)",
                Icon: Columns3,
              },
              {
                value: "vertical",
                label: "Hiển thị hàng dọc (12 dòng)",
                Icon: Rows3,
              },
              {
                value: "monthly",
                label: "Lọc theo tháng (1 tháng)",
                Icon: CalendarDays,
              },
            ] as const
          ).map(({ value, label, Icon }) => {
            const active = viewMode === value;
            return (
              <div key={value} className="group relative flex items-center">
                <button
                  type="button"
                  aria-pressed={active}
                  aria-label={label}
                  title={label}
                  onClick={() => setViewMode(value)}
                  className={`flex h-8 w-9 cursor-pointer items-center justify-center rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
                    active
                      ? "bg-surface text-accent shadow-xs ring-1 ring-accent/25"
                      : "text-secondary hover:text-primary"
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>
                <span
                  role="tooltip"
                  className="pointer-events-none absolute top-[calc(100%+8px)] left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-lg border border-border bg-popover px-2.5 py-1 text-xs font-semibold text-primary opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
                >
                  {label}
                </span>
              </div>
            );
          })}
        </div>
        {extraControls ? (
          <div className="flex flex-wrap items-center gap-2 border-l border-border pl-2.5">
            {extraControls}
          </div>
        ) : null}
      </div>

      <B2ColumnVisibilityControl
        visibleColumns={visibleColumns}
        onToggle={handleToggleColumn}
        monthScopeLabel={activeMonth ? `Tháng ${activeMonth}` : undefined}
      />
    </div>
  );

  if (isImportOpen) {
    return (
      <B2ImportView
        filters={applied}
        onBack={() => setIsImportOpen(false)}
        onImported={() => setReloadTick((t) => t + 1)}
      />
    );
  }

  return (
    <PageFrame maxWidth="full">
      <PageHeader
        artwork="evaluation"
        icon={<Layers className="h-6 w-6" />}
        title="Đánh giá lương P2"
        actions={
          <>
            <AppDropdownButton
              label={isExportingExcel ? "Đang xuất..." : "Xuất file"}
              icon={<FileSpreadsheet className="h-3.5 w-3.5" />}
              tone="green"
              isDisabled={isExportingExcel}
              items={[
                {
                  id: "export-summary",
                  label: "Xuất File tổng hợp",
                  icon: <FileBarChart2 className="h-4 w-4" />,
                  onClick: () => setIsSummaryExportOpen(true),
                },
                {
                  id: "export-zip",
                  label: "Xuất file đánh giá (ZIP)",
                  icon: <FileArchive className="h-4 w-4" />,
                  isDisabled: isLoading || items.length === 0,
                  onClick: () => setIsZipExportOpen(true),
                },
                {
                  id: "export-excel",
                  label: isExportingExcel ? "Đang xuất Excel..." : "Xuất Excel",
                  icon: <Download className="h-4 w-4" />,
                  isDisabled: isExportingExcel,
                  onClick: () => void handleExportExcel(),
                },
              ]}
            />
            <AppButton
              label="Import Excel"
              variant="primary"
              size="sm"
              icon={<Upload className="h-4 w-4" />}
              onClick={() => setIsImportOpen(true)}
            />
            <AppButton
              label="Làm mới"
              variant="secondary"
              size="sm"
              icon={<RefreshCw className="h-4 w-4" />}
              isDisabled={isLoading}
              onClick={() => setReloadTick((t) => t + 1)}
            />
          </>
        }
      />

      <B2SummaryMetricsStrip
        data={summaryMetrics}
        year={applied.year}
        isInitialLoading={isLoading && items.length === 0 && total === 0}
      />

      {lookupError ? <InlineErrorBanner message={lookupError} /> : null}

      <FilterBar
        primaryControls={
          <>
            <div className="w-full sm:w-[156px]">
              <AppSelect
                label="Năm"
                value={String(draft.year)}
                onChange={(val) => {
                  const nextYear = Number(val);
                  if (Number.isInteger(nextYear)) {
                    setDraft((p) => ({ ...p, year: nextYear }));
                  }
                }}
                options={yearOptions}
                hasClear={false}
                hasSearch={false}
              />
            </div>

            <div className="w-full sm:min-w-[200px] sm:flex-1">
              <AppSelect
                label="Công ty"
                value={draft.companyId}
                onChange={(companyId) =>
                  setDraft((p) => ({ ...p, companyId, departmentId: "" }))
                }
                options={companyOptions}
                placeholder={companiesLoading ? "Đang tải công ty..." : "Tất cả công ty"}
                isDisabled={companiesLoading}
                hasClear
              />
            </div>

            <div className="w-full sm:min-w-[190px] sm:flex-1">
              <AppSelect
                label="Phòng ban"
                value={draft.departmentId}
                onChange={(departmentId) => setDraft((p) => ({ ...p, departmentId }))}
                options={departmentOptions}
                placeholder={
                  !draft.companyId
                    ? "Chọn công ty trước"
                    : departmentsLoading
                      ? "Đang tải phòng ban..."
                      : "Tất cả phòng ban"
                }
                isDisabled={!draft.companyId || departmentsLoading}
                disabledMessage={!draft.companyId ? "Chọn công ty trước" : undefined}
                hasClear
              />
            </div>

            <div className="w-full sm:min-w-[210px] sm:flex-1">
              <AppTextInput
                label="Tìm nhân sự"
                type="search"
                startIcon="search"
                hasClear
                value={draft.keyword}
                onChange={(keyword) => setDraft((p) => ({ ...p, keyword }))}
                placeholder="Mã NV, họ tên, chức danh..."
                onEnter={handleApplyFilters}
                inputRef={searchInputRef}
              />
            </div>
          </>
        }
        applyLabel="Tìm kiếm"
        onApply={handleApplyFilters}
        onReset={hasActiveFilters ? handleResetFilters : undefined}
        isDirty={isFilterDirty}
        chips={activeChips}
      />

      {viewMode === "vertical" ? (
        <B2VerticalListView
          rows={items}
          year={applied.year}
          visibleColumns={visibleColumns}
          isLoading={isLoading}
          error={error}
          onRetry={() => setReloadTick((t) => t + 1)}
          onEdit={openEditDialog}
          pagination={paginationConfig}
          renderToolbar={(controls) => (
            <div className="rounded-xl border border-border bg-surface px-3.5 py-1">
              {renderToolbarContent(controls)}
            </div>
          )}
        />
      ) : viewMode === "monthly" ? (
        <B2MonthlyListView
          rows={items}
          year={applied.year}
          month={selectedMonth}
          onMonthChange={setSelectedMonth}
          visibleColumns={visibleColumns}
          isLoading={isLoading}
          error={error}
          isUnauthorized={isUnauthorized}
          onRetry={() => setReloadTick((t) => t + 1)}
          onEdit={openEditDialog}
          pagination={paginationConfig}
          renderToolbar={(controls) => (
            <div className="rounded-xl border border-border bg-surface px-3.5 py-1">
              {renderToolbarContent(controls)}
            </div>
          )}
        />
      ) : (
        <B2HorizontalMatrixView
          rows={items}
          year={applied.year}
          visibleColumns={visibleColumns}
          isLoading={isLoading}
          error={error}
          isUnauthorized={isUnauthorized}
          onRetry={() => setReloadTick((t) => t + 1)}
          onEdit={openEditDialog}
          pagination={paginationConfig}
          toolbar={renderToolbarContent()}
        />
      )}

      <B2ScoreEditDialog
        isOpen={Boolean(editTarget)}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
        row={editTarget?.row ?? null}
        year={applied.year}
        initialMonth={editTarget?.month ?? activeMonth ?? 1}
        onlyMonth={activeMonth}
        onSaved={() => setReloadTick((t) => t + 1)}
      />

      <B2SummaryExportDialog
        isOpen={isSummaryExportOpen}
        onOpenChange={setIsSummaryExportOpen}
        filters={applied}
        defaultMonth={activeMonth ?? 1}
        companyLabel={appliedCompanyLabel}
        departmentLabel={appliedDepartmentLabel}
      />

      <B2ZipExportDialog
        isOpen={isZipExportOpen}
        onOpenChange={setIsZipExportOpen}
        filters={applied}
        defaultMonth={activeMonth ?? 1}
        companyLabel={appliedCompanyLabel}
        departmentLabel={appliedDepartmentLabel}
      />

    </PageFrame>
  );
}
