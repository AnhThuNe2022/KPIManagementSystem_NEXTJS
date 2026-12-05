"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAppToast, type ActiveFilterChip, type SelectOption } from "@/components/ds";
import type { CompanyDto } from "@/features/company/types";
import type { DepartmentDto } from "@/features/department/types";
import type { EvaluationTypeOption } from "@/features/evaluation/types";
import { useExcelExport } from "@/features/statistics/hooks/useExcelExport";
import type { JobPosition } from "@/features/user/types";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";
import { kpiReportApi } from "../services/kpiReportApi";
import {
  PeriodType,
  type KpiReportFilters,
  type KpiReportItemDto,
  type KpiReportResponse,
  type PeriodSupportDto,
  type ReportTableRow,
} from "../types";
import {
  EMPTY_REPORT_FILTERS,
  PERIOD_TYPE_LABELS,
  arePeriodSupportsEqual,
  areReportFiltersEqual,
  buildKpiReportFiltersPayload,
  buildPeriodRangeOptions,
  buildSupportedPeriodTypeOptions,
  isInvalidPeriodRange,
  scoreTierOf,
} from "../utils";

export function useKpiReportsState() {
  const showToast = useAppToast();

  const [types, setTypes] = useState<EvaluationTypeOption[]>([]);
  const [companies, setCompanies] = useState<CompanyDto[]>([]);
  const [departments, setDepartments] = useState<DepartmentDto[]>([]);
  const [deptNameById, setDeptNameById] = useState<Record<string, string>>({});
  const [jobPositions, setJobPositions] = useState<JobPosition[]>([]);

  const [lookupBusy, setLookupBusy] = useState(true);
  const [lookupError, setLookupError] = useState("");
  const [supportBusy, setSupportBusy] = useState(false);
  const [deptBusy, setDeptBusy] = useState(false);

  const [defaultTypeId, setDefaultTypeId] = useState("");
  const [draftFilters, setDraftFilters] = useState<KpiReportFilters>(EMPTY_REPORT_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<KpiReportFilters>(EMPTY_REPORT_FILTERS);
  const [draftSupport, setDraftSupport] = useState<PeriodSupportDto | null>(null);
  const [appliedSupport, setAppliedSupport] = useState<PeriodSupportDto | null>(null);
  const [initialized, setInitialized] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [revision, setRevision] = useState(0);
  const [lookupRevision, setLookupRevision] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [report, setReport] = useState<KpiReportResponse | null>(null);
  const [selectedRow, setSelectedRow] = useState<KpiReportItemDto | null>(null);
  const [supportError, setSupportError] = useState("");
  const [supportRetryKey, setSupportRetryKey] = useState(0);

  const excelExport = useExcelExport();
  const resetExport = excelExport.reset;
  const runExport = excelExport.run;

  const supportCacheRef = useRef<Map<string, PeriodSupportDto>>(new Map());
  const defaultTypeIdRef = useRef("");
  const hasSeededDefaultTypeRef = useRef(false);
  const pendingResetApplyRef = useRef<KpiReportFilters | null>(null);
  const appliedTypeIdRef = useRef("");
  const appliedSupportRef = useRef<PeriodSupportDto | null>(null);

  useEffect(() => {
    appliedTypeIdRef.current = appliedFilters.evaluationTypeId;
    appliedSupportRef.current = appliedSupport;
  }, [appliedFilters.evaluationTypeId, appliedSupport]);

  // 1. Initial lookup load (Types, Companies, JobPositions + initial PeriodsSupport)
  useEffect(() => {
    const controller = new AbortController();
    setLookupBusy(true);
    setLookupError("");

    Promise.allSettled([
      kpiReportApi.getEvaluationTypes(controller.signal),
      kpiReportApi.getCompanies(controller.signal),
      kpiReportApi.getJobPositions(controller.signal),
    ]).then(async ([typeResult, companyResult, jobResult]) => {
      if (controller.signal.aborted) return;

      const parsedTypes = typeResult.status === "fulfilled" ? typeResult.value : [];
      const parsedCompanies = companyResult.status === "fulfilled" ? companyResult.value : [];
      const parsedJobs = jobResult.status === "fulfilled" ? jobResult.value : [];

      setTypes(parsedTypes);
      setCompanies(parsedCompanies);
      setJobPositions(parsedJobs);

      const firstFailed = [typeResult, companyResult, jobResult].find(
        (res) => res.status === "rejected" && !isAbortError(res.reason),
      );
      if (firstFailed?.status === "rejected") {
        setLookupError(
          getErrorMessage(
            firstFailed.reason,
            "Chưa tải đủ dữ liệu bộ lọc. Vui lòng thử làm mới.",
          ),
        );
      }

      const nextDefaultTypeId = parsedTypes[0]?.id ?? "";
      defaultTypeIdRef.current = nextDefaultTypeId;
      setDefaultTypeId(nextDefaultTypeId);

      if (nextDefaultTypeId && !hasSeededDefaultTypeRef.current) {
        hasSeededDefaultTypeRef.current = true;
        setSupportError("");
        let initialSupport = supportCacheRef.current.get(nextDefaultTypeId) ?? null;
        if (!initialSupport) {
          try {
            initialSupport = await kpiReportApi.getPeriodsSupport(
              nextDefaultTypeId,
              controller.signal,
            );
            if (!controller.signal.aborted && initialSupport) {
              supportCacheRef.current.set(nextDefaultTypeId, initialSupport);
            }
          } catch (cause: unknown) {
            if (!controller.signal.aborted && !isAbortError(cause)) {
              setSupportError(
                getErrorMessage(cause, "Không tải được loại kỳ hỗ trợ cho biểu mẫu này."),
              );
            }
            initialSupport = null;
          }
        }
        if (controller.signal.aborted) return;

        const initialFilters: KpiReportFilters = {
          ...EMPTY_REPORT_FILTERS,
          evaluationTypeId: nextDefaultTypeId,
        };
        setDraftSupport(initialSupport);
        setAppliedSupport(initialSupport);
        setDraftFilters(initialFilters);
        setAppliedFilters(initialFilters);
      }

      setInitialized(true);
      setLookupBusy(false);
    });

    return () => controller.abort();
  }, [lookupRevision]);

  // 2. Load periods support when user changes Evaluation Type
  useEffect(() => {
    if (!initialized) return;
    const typeId = draftFilters.evaluationTypeId;
    if (!typeId) {
      pendingResetApplyRef.current = null;
      setDraftSupport(null);
      setSupportError("");
      setSupportBusy(false);
      return;
    }

    const applyResolvedSupport = (support: PeriodSupportDto) => {
      setSupportError("");
      setDraftSupport(support);
      setDraftFilters((prev) => {
        if (!prev.periodType) return prev;
        const mode = Number(prev.periodType) as PeriodType;
        const supported =
          (mode === PeriodType.Month && support.hasMonth) ||
          (mode === PeriodType.Quarter && support.hasQuarter) ||
          (mode === PeriodType.HaftYear && support.hasHalfYear) ||
          (mode === PeriodType.Year && support.hasYear);
        return supported ? prev : { ...prev, periodType: "", fromValue: "", toValue: "" };
      });

      const pendingReset = pendingResetApplyRef.current;
      if (pendingReset && pendingReset.evaluationTypeId === typeId) {
        pendingResetApplyRef.current = null;
        setAppliedSupport(support);
        setAppliedFilters(pendingReset);
        setPage(1);
        setRevision((v) => v + 1);
      } else if (appliedTypeIdRef.current === typeId && !appliedSupportRef.current) {
        setAppliedSupport(support);
      }
    };

    const cached = supportCacheRef.current.get(typeId);
    if (cached) {
      applyResolvedSupport(cached);
      setSupportBusy(false);
      return;
    }

    const controller = new AbortController();
    setSupportBusy(true);
    setSupportError("");

    kpiReportApi
      .getPeriodsSupport(typeId, controller.signal)
      .then((support) => {
        if (controller.signal.aborted) return;
        supportCacheRef.current.set(typeId, support);
        applyResolvedSupport(support);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted || isAbortError(cause)) return;
        const message = getErrorMessage(cause, "Không tải được loại kỳ hỗ trợ cho biểu mẫu này.");
        pendingResetApplyRef.current = null;
        setDraftSupport(null);
        setDraftFilters((prev) =>
          prev.periodType || prev.fromValue || prev.toValue
            ? { ...prev, periodType: "", fromValue: "", toValue: "" }
            : prev,
        );
        setSupportError(message);
        showToast("error", message, "kpi-report-period-support-err");
      })
      .finally(() => {
        if (!controller.signal.aborted) setSupportBusy(false);
      });

    return () => controller.abort();
  }, [initialized, draftFilters.evaluationTypeId, supportRetryKey, showToast]);

  // 3. Load departments whenever selected company changes
  useEffect(() => {
    const companyId = draftFilters.companyId;
    if (!companyId) {
      setDepartments([]);
      setDeptBusy(false);
      return;
    }

    const controller = new AbortController();
    setDeptBusy(true);

    kpiReportApi
      .getDepartments(companyId, controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) {
          setDepartments(rows);
          if (rows.length > 0) {
            setDeptNameById((prev) => {
              const next = { ...prev };
              for (const d of rows) next[String(d.id)] = d.name.trim();
              return next;
            });
          }
        }
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted || isAbortError(cause)) return;
        setDepartments([]);
        showToast(
          "error",
          getErrorMessage(cause, "Không tải được danh sách phòng ban."),
          "kpi-report-dept-err",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setDeptBusy(false);
      });

    return () => controller.abort();
  }, [draftFilters.companyId, showToast]);

  const appliedFilterPayload = useMemo(
    () => buildKpiReportFiltersPayload(appliedFilters, appliedSupport),
    [appliedFilters, appliedSupport],
  );
  const appliedPayload = useMemo(
    () => ({ ...appliedFilterPayload, IsExportAll: false, Page: page, PageSize: pageSize }),
    [appliedFilterPayload, page, pageSize],
  );

  const blockedSupportError = !appliedSupport ? supportError : "";
  const awaitingSupport = Boolean(
    appliedFilters.evaluationTypeId && !appliedSupport && !blockedSupportError,
  );

  // Abort in-flight export whenever applied query or filter revision changes
  useEffect(() => {
    resetExport();
  }, [appliedFilterPayload, revision, resetExport]);

  // 4. Fetch paginated KPI report whenever appliedPayload / support / revision changes
  useEffect(() => {
    if (!initialized) return;
    if (!appliedFilters.evaluationTypeId) {
      setReport({ total: 0, page: 1, pageSize: appliedPayload.PageSize, items: [] });
      setLoading(false);
      setError("");
      setIsUnauthorized(false);
      return;
    }

    if (blockedSupportError) {
      setReport(null);
      setError(blockedSupportError);
      setLoading(false);
      return;
    }

    if (awaitingSupport) {
      setReport(null);
      setError("");
      setLoading(true);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError("");
    setIsUnauthorized(false);

    kpiReportApi
      .getReports(appliedPayload, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(result.total / appliedPayload.PageSize));
        if (appliedPayload.Page > lastPage) {
          setPage(lastPage);
          return;
        }
        setReport(result);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted || isAbortError(cause)) return;
        setReport(null);
        setIsUnauthorized(
          cause instanceof ApiRequestError &&
            (cause.status === 401 || cause.code === "UNAUTHORIZED"),
        );
        setError(
          getErrorMessage(cause, "Chưa tải được dữ liệu báo cáo KPI. Vui lòng thử lại."),
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [
    initialized,
    appliedFilters.evaluationTypeId,
    blockedSupportError,
    awaitingSupport,
    appliedPayload,
    revision,
  ]);

  // Derived option lists
  const typeSelectOptions: SelectOption[] = useMemo(
    () => types.map((t) => ({ value: t.id, label: t.name })),
    [types],
  );
  const periodTypeOptions = useMemo(
    () => buildSupportedPeriodTypeOptions(draftSupport),
    [draftSupport],
  );
  const draftPeriodMode: PeriodType | null = draftFilters.periodType
    ? (Number(draftFilters.periodType) as PeriodType)
    : null;
  const periodRangeOptions = useMemo(
    () => buildPeriodRangeOptions(draftPeriodMode),
    [draftPeriodMode],
  );
  const companySelectOptions: SelectOption[] = useMemo(
    () => companies.map((c) => ({ value: String(c.id), label: c.companyName.trim() })),
    [companies],
  );
  const companyByCodeOrId = useMemo(() => {
    const map = new Map<string, CompanyDto>();
    for (const c of companies) {
      map.set(String(c.id), c);
      if (c.companyCode) map.set(c.companyCode.toUpperCase(), c);
    }
    return map;
  }, [companies]);
  const departmentSelectOptions: SelectOption[] = useMemo(
    () => departments.map((d) => ({ value: String(d.id), label: d.name.trim() })),
    [departments],
  );
  const jobSelectOptions: SelectOption[] = useMemo(
    () => jobPositions.map((j) => ({ value: String(j.id), label: j.name.trim() })),
    [jobPositions],
  );

  const invalidRange = isInvalidPeriodRange(
    draftFilters.fromValue,
    draftFilters.toValue,
    draftPeriodMode,
  );

  const hasPendingChanges = useMemo(
    () =>
      !areReportFiltersEqual(draftFilters, appliedFilters) ||
      !arePeriodSupportsEqual(draftSupport, appliedSupport),
    [appliedFilters, appliedSupport, draftFilters, draftSupport],
  );

  const hasSecondaryFilters = Boolean(
    draftFilters.periodType ||
      draftFilters.fromValue ||
      draftFilters.toValue ||
      draftFilters.keyword.trim() ||
      draftFilters.companyId ||
      draftFilters.departmentId ||
      draftFilters.jobPositionId,
  );

  const hasAppliedSecondaryFilters = Boolean(
    appliedFilters.periodType ||
      appliedFilters.fromValue ||
      appliedFilters.toValue ||
      appliedFilters.keyword.trim() ||
      appliedFilters.companyId ||
      appliedFilters.departmentId ||
      appliedFilters.jobPositionId,
  );

  const advancedActiveCount = useMemo(
    () =>
      [
        draftFilters.keyword.trim(),
        draftFilters.companyId,
        draftFilters.departmentId,
        draftFilters.jobPositionId,
      ].filter(Boolean).length,
    [
      draftFilters.keyword,
      draftFilters.companyId,
      draftFilters.departmentId,
      draftFilters.jobPositionId,
    ],
  );

  const activeTypeName =
    types.find((t) => t.id === appliedFilters.evaluationTypeId)?.name ?? "Chưa chọn loại đánh giá";
  const activeCompanyName = appliedFilters.companyId
    ? companies.find((c) => String(c.id) === appliedFilters.companyId)?.companyName ?? "1 công ty"
    : "Tất cả công ty";
  const activePeriodLabel = useMemo(() => {
    if (!appliedFilters.periodType) return "Tất cả loại kỳ";
    const modeLabel =
      PERIOD_TYPE_LABELS[Number(appliedFilters.periodType) as PeriodType] ?? "Kỳ";
    if (appliedFilters.fromValue && appliedFilters.toValue) {
      return appliedFilters.fromValue === appliedFilters.toValue
        ? `${modeLabel} · ${appliedFilters.fromValue}`
        : `${modeLabel} · ${appliedFilters.fromValue} → ${appliedFilters.toValue}`;
    }
    if (appliedFilters.fromValue) return `${modeLabel} · Từ ${appliedFilters.fromValue}`;
    if (appliedFilters.toValue) return `${modeLabel} · Đến ${appliedFilters.toValue}`;
    return `Theo ${modeLabel.toLocaleLowerCase("vi")}`;
  }, [appliedFilters.periodType, appliedFilters.fromValue, appliedFilters.toValue]);

  const scopeSummary = `${activeTypeName} · ${activePeriodLabel} · ${activeCompanyName}`;

  const items = useMemo(() => report?.items ?? [], [report]);
  const rows: ReportTableRow[] = useMemo(
    () =>
      items.map((item, index) => ({
        ...item,
        _rowKey: `${item.userId}-${item.companyId ?? "x"}-${item.departmentName ?? ""}-${index}`,
      })),
    [items],
  );
  const total = report?.total ?? null;

  const pageMetrics = useMemo(() => {
    if (!items.length) {
      return { avgScore: null, avgCount: null, uniqueUnits: 0 };
    }
    const validScores = items.filter((item) => Number.isFinite(item.scoreAvg));
    const avgScore = validScores.length
      ? validScores.reduce((sum, item) => sum + item.scoreAvg, 0) / validScores.length
      : null;
    const avgCount =
      items.reduce((sum, item) => sum + Number(item.evaluationCount || 0), 0) / items.length;
    const uniqueUnits = new Set(items.map((item) => item.companyName).filter(Boolean)).size;
    return { avgScore, avgCount, uniqueUnits };
  }, [items]);

  const pageAvgScoreTier =
    pageMetrics.avgScore !== null ? scoreTierOf(pageMetrics.avgScore) : null;

  // Handlers
  const handleApplyFilters = useCallback(() => {
    pendingResetApplyRef.current = null;
    if (!draftFilters.evaluationTypeId) {
      showToast(
        "warning",
        "Vui lòng chọn loại đánh giá trước khi lọc báo cáo.",
        "kpi-report-missing-type",
      );
      return;
    }
    if (invalidRange) {
      showToast(
        "warning",
        "Khoảng thời gian chưa hợp lệ: mốc 'Từ' phải nhỏ hơn hoặc bằng mốc 'Đến'.",
        "kpi-report-invalid-range",
      );
      return;
    }
    if (supportBusy || !draftSupport) {
      if (!supportBusy && supportError) {
        showToast("warning", supportError, "kpi-report-support-blocked");
      }
      return;
    }
    const normalized: KpiReportFilters = {
      ...draftFilters,
      keyword: draftFilters.keyword.trim(),
    };
    setDraftFilters(normalized);
    setAppliedFilters(normalized);
    setAppliedSupport(draftSupport);
    setPage(1);
    setRevision((v) => v + 1);
  }, [draftFilters, draftSupport, invalidRange, supportBusy, supportError, showToast]);

  const handleResetFilters = useCallback(() => {
    const baseTypeId = defaultTypeIdRef.current || types[0]?.id || "";
    const nextFilters: KpiReportFilters = {
      ...EMPTY_REPORT_FILTERS,
      evaluationTypeId: baseTypeId,
    };

    if (!baseTypeId) {
      pendingResetApplyRef.current = null;
      setDraftFilters(nextFilters);
      setDepartments([]);
      setDraftSupport(null);
      setAppliedSupport(null);
      setAppliedFilters(nextFilters);
      setPage(1);
      return;
    }

    const cached = supportCacheRef.current.get(baseTypeId);
    const sameTypeReady =
      baseTypeId === draftFilters.evaluationTypeId && draftSupport !== null && !supportBusy;
    if (cached || sameTypeReady) {
      pendingResetApplyRef.current = null;
      const nextSupport = cached ?? draftSupport;
      setDraftFilters(nextFilters);
      setDepartments([]);
      setDraftSupport(nextSupport);
      setAppliedSupport(nextSupport);
      setAppliedFilters(nextFilters);
      setPage(1);
      setRevision((v) => v + 1);
      return;
    }

    pendingResetApplyRef.current = nextFilters;
    const sameType = baseTypeId === draftFilters.evaluationTypeId;
    setDraftFilters(nextFilters);
    setDepartments([]);
    if (sameType) {
      setSupportRetryKey((v) => v + 1);
    }
  }, [types, draftFilters.evaluationTypeId, draftSupport, supportBusy]);

  const handleRefresh = useCallback(() => {
    if (lookupError || types.length === 0) {
      setLookupRevision((v) => v + 1);
    }
    if (draftFilters.evaluationTypeId && (!draftSupport || !appliedSupport || supportError)) {
      setSupportRetryKey((v) => v + 1);
    }
    setRevision((v) => v + 1);
  }, [
    lookupError,
    types.length,
    draftFilters.evaluationTypeId,
    draftSupport,
    appliedSupport,
    supportError,
  ]);

  const handleRetryLookup = useCallback(() => {
    setLookupRevision((v) => v + 1);
  }, []);

  const handleExportExcel = useCallback(() => {
    if (error || !total || excelExport.state === "loading") return;
    void runExport((signal) => kpiReportApi.exportExcel(appliedPayload, signal), {
      shouldMarkComplete: (exportedCount) => exportedCount > 0,
      onSuccess: (exportedCount) => {
        if (exportedCount > 0) {
          showToast(
            "success",
            `Đã xuất ${exportedCount.toLocaleString("vi-VN")} nhân sự ra file Excel.`,
            "kpi-report-export-ok",
          );
        } else {
          showToast("info", "Không có dữ liệu phù hợp để xuất Excel.", "kpi-report-export-empty");
        }
      },
      onError: (cause) => {
        showToast(
          "error",
          getErrorMessage(cause, "Chưa xuất được file Excel. Vui lòng thử lại."),
          "kpi-report-export-err",
        );
      },
    });
  }, [appliedPayload, error, excelExport.state, runExport, showToast, total]);

  const applyFilterPatch = useCallback((patch: Partial<KpiReportFilters>) => {
    pendingResetApplyRef.current = null;
    setDraftFilters((prev) => ({ ...prev, ...patch }));
    setAppliedFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
    setRevision((v) => v + 1);
  }, []);

  const activeChips: ActiveFilterChip[] = useMemo(() => {
    const chips: ActiveFilterChip[] = [];

    if (appliedFilters.periodType) {
      chips.push({
        key: "periodType",
        label: `Kỳ: ${activePeriodLabel}`,
        onRemove: () => applyFilterPatch({ periodType: "", fromValue: "", toValue: "" }),
      });
    }

    if (appliedFilters.keyword.trim()) {
      chips.push({
        key: "keyword",
        label: `Từ khóa: ${appliedFilters.keyword.trim()}`,
        onRemove: () => applyFilterPatch({ keyword: "" }),
      });
    }

    if (appliedFilters.companyId) {
      const companyLabel =
        companies.find((c) => String(c.id) === appliedFilters.companyId)?.companyName ??
        appliedFilters.companyId;
      chips.push({
        key: "companyId",
        label: `Công ty: ${companyLabel}`,
        onRemove: () => applyFilterPatch({ companyId: "", departmentId: "" }),
      });
    }

    if (appliedFilters.departmentId) {
      const deptLabel =
        departments.find((d) => String(d.id) === appliedFilters.departmentId)?.name ??
        deptNameById[appliedFilters.departmentId] ??
        appliedFilters.departmentId;
      chips.push({
        key: "departmentId",
        label: `Phòng ban: ${deptLabel}`,
        onRemove: () => applyFilterPatch({ departmentId: "" }),
      });
    }

    if (appliedFilters.jobPositionId) {
      const jobLabel =
        jobPositions.find((j) => String(j.id) === appliedFilters.jobPositionId)?.name ??
        appliedFilters.jobPositionId;
      chips.push({
        key: "jobPositionId",
        label: `Chức vụ: ${jobLabel}`,
        onRemove: () => applyFilterPatch({ jobPositionId: "" }),
      });
    }

    return chips;
  }, [
    appliedFilters,
    activePeriodLabel,
    companies,
    departments,
    deptNameById,
    jobPositions,
    applyFilterPatch,
  ]);

  const selectedCompanyFullName = useMemo(() => {
    if (!selectedRow) return undefined;
    return (
      companyByCodeOrId.get(String(selectedRow.companyId ?? ""))?.companyName ||
      (selectedRow.companyName
        ? companyByCodeOrId.get(selectedRow.companyName.toUpperCase())?.companyName
        : undefined)
    );
  }, [companyByCodeOrId, selectedRow]);

  return {
    typeSelectOptions,
    periodTypeOptions,
    periodRangeOptions,
    companySelectOptions,
    companyByCodeOrId,
    departmentSelectOptions,
    jobSelectOptions,
    defaultTypeId,
    draftFilters,
    setDraftFilters,
    appliedFilters,
    draftSupport,
    lookupBusy,
    lookupError,
    supportBusy,
    deptBusy,
    loading,
    error,
    isUnauthorized,
    page,
    setPage,
    pageSize,
    setPageSize,
    rows,
    items,
    total,
    selectedRow,
    setSelectedRow,
    selectedCompanyFullName,
    exportState: excelExport.state,
    invalidRange,
    hasPendingChanges,
    hasSecondaryFilters,
    hasAppliedSecondaryFilters,
    advancedActiveCount,
    activeChips,
    scopeSummary,
    pageMetrics,
    pageAvgScoreTier,
    appliedFilterPayload,
    handleApplyFilters,
    handleResetFilters,
    handleRefresh,
    handleRetryLookup,
    handleExportExcel,
  };
}
