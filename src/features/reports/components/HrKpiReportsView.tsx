"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Check,
  Download,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import {
  AppButton,
  AppSelect,
  AppTextInput,
  CompanyChip,
  DataTable,
  FilterBar,
  InlineErrorBanner,
  PageFrame,
  PageHeader,
  TagBadge,
  UserIdentityCell,
  pixel,
  proportional,
  useAppToast,
  type ActiveFilterChip,
  type SelectOption,
  type TableColumn,
} from "@/components/ds";
import type { CompanyDto } from "@/features/company/types";
import type { DepartmentDto } from "@/features/department/types";
import type { EvaluationTypeOption } from "@/features/evaluation/types";
import type { JobPosition } from "@/features/user/types";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";
import { kpiReportApi } from "../services/kpiReportApi";
import {
  EMPTY_REPORT_FILTERS,
  PERIOD_TYPE_LABELS,
  PeriodType,
  buildKpiReportPayload,
  buildPeriodRangeOptions,
  buildSupportedPeriodTypeOptions,
  formatScore,
  isInvalidPeriodRange,
  roleBadgeTone,
  scoreTierOf,
  type KpiReportFilters,
  type KpiReportItemDto,
  type KpiReportResponse,
  type PeriodSupportDto,
} from "../types";
import { KpiReportDetailDialog } from "./KpiReportDetailDialog";

interface ReportTableRow extends KpiReportItemDto {
  _rowKey: string;
}

export function HrKpiReportsView() {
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
  const [exportState, setExportState] = useState<"idle" | "loading" | "complete">("idle");

  const exportController = useRef<AbortController | null>(null);
  const resetController = useRef<AbortController | null>(null);
  const supportCacheRef = useRef<Map<string, PeriodSupportDto>>(new Map());
  const defaultTypeIdRef = useRef("");
  const hasSeededDefaultTypeRef = useRef(false);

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

      const defaultTypeId = parsedTypes[0]?.id ?? "";
      defaultTypeIdRef.current = defaultTypeId;

      if (defaultTypeId && !hasSeededDefaultTypeRef.current) {
        let initialSupport = supportCacheRef.current.get(defaultTypeId) ?? null;
        if (!initialSupport) {
          try {
            initialSupport = await kpiReportApi.getPeriodsSupport(
              defaultTypeId,
              controller.signal,
            );
            if (!controller.signal.aborted && initialSupport) {
              supportCacheRef.current.set(defaultTypeId, initialSupport);
            }
          } catch {
            initialSupport = null;
          }
        }
        if (controller.signal.aborted) return;

        const initialFilters: KpiReportFilters = {
          ...EMPTY_REPORT_FILTERS,
          evaluationTypeId: defaultTypeId,
        };
        hasSeededDefaultTypeRef.current = true;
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

  // 2. Load periods support when user changes Evaluation Type (uses cache to avoid duplicate calls)
  useEffect(() => {
    if (!initialized) return;
    const typeId = draftFilters.evaluationTypeId;
    if (!typeId) {
      setDraftSupport(null);
      setSupportBusy(false);
      return;
    }

    const reconcilePeriodType = (support: PeriodSupportDto) => {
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
    };

    const cached = supportCacheRef.current.get(typeId);
    if (cached) {
      reconcilePeriodType(cached);
      setSupportBusy(false);
      return;
    }

    const controller = new AbortController();
    setSupportBusy(true);

    kpiReportApi
      .getPeriodsSupport(typeId, controller.signal)
      .then((support) => {
        if (controller.signal.aborted) return;
        supportCacheRef.current.set(typeId, support);
        reconcilePeriodType(support);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted || isAbortError(cause)) return;
        setDraftSupport(null);
        showToast(
          "error",
          getErrorMessage(cause, "Không tải được loại kỳ hỗ trợ cho biểu mẫu này."),
          "kpi-report-period-support-err",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setSupportBusy(false);
      });

    return () => controller.abort();
  }, [initialized, draftFilters.evaluationTypeId, showToast]);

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

  // 4. Fetch paginated KPI report whenever applied filters, page, pageSize, or revision change
  const appliedPayload = useMemo(
    () => buildKpiReportPayload(appliedFilters, appliedSupport, page, pageSize),
    [appliedFilters, appliedSupport, page, pageSize],
  );

  useEffect(() => {
    if (!initialized) return;
    if (!appliedFilters.evaluationTypeId) {
      setReport({ total: 0, page: 1, pageSize, items: [] });
      setLoading(false);
      setError("");
      setIsUnauthorized(false);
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
        const lastPage = Math.max(1, Math.ceil(result.total / pageSize));
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setReport(result);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted || isAbortError(cause)) return;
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
  }, [initialized, appliedFilters.evaluationTypeId, appliedPayload, page, pageSize, revision]);

  useEffect(
    () => () => {
      exportController.current?.abort();
      resetController.current?.abort();
    },
    [],
  );

  useEffect(() => {
    if (exportState !== "complete") return;
    const timer = window.setTimeout(() => setExportState("idle"), 1400);
    return () => window.clearTimeout(timer);
  }, [exportState]);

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
    () =>
      companies.map((c) => ({
        value: String(c.id),
        label: c.companyName.trim(),
      })),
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

  const hasPendingChanges =
    JSON.stringify({ ...draftFilters, keyword: draftFilters.keyword.trim() }) !==
      JSON.stringify({ ...appliedFilters, keyword: appliedFilters.keyword.trim() }) ||
    JSON.stringify(draftSupport) !== JSON.stringify(appliedSupport);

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

  // Active applied scope summary
  const activeTypeName =
    types.find((t) => t.id === appliedFilters.evaluationTypeId)?.name ??
    "Chưa chọn loại đánh giá";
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

  // Table rows & page metrics (computed strictly from real API results)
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
    resetController.current?.abort();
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
    if (supportBusy) return;
    const normalized: KpiReportFilters = {
      ...draftFilters,
      keyword: draftFilters.keyword.trim(),
    };
    setDraftFilters(normalized);
    setAppliedFilters(normalized);
    setAppliedSupport(draftSupport);
    setPage(1);
    setRevision((v) => v + 1);
  }, [draftFilters, draftSupport, invalidRange, supportBusy, showToast]);

  const handleResetFilters = useCallback(() => {
    resetController.current?.abort();
    const baseTypeId = defaultTypeIdRef.current || types[0]?.id || "";
    const nextFilters: KpiReportFilters = {
      ...EMPTY_REPORT_FILTERS,
      evaluationTypeId: baseTypeId,
    };
    setDraftFilters(nextFilters);
    setDepartments([]);

    if (!baseTypeId) {
      setDraftSupport(null);
      setAppliedSupport(null);
      setAppliedFilters(nextFilters);
      setPage(1);
      return;
    }

    const cached = supportCacheRef.current.get(baseTypeId);
    if (cached || baseTypeId === draftFilters.evaluationTypeId) {
      const nextSupport = cached ?? draftSupport;
      setDraftSupport(nextSupport);
      setAppliedSupport(nextSupport);
      setAppliedFilters(nextFilters);
      setPage(1);
      setRevision((v) => v + 1);
      return;
    }

    const controller = new AbortController();
    resetController.current = controller;
    kpiReportApi
      .getPeriodsSupport(baseTypeId, controller.signal)
      .then((support) => {
        if (controller.signal.aborted) return;
        supportCacheRef.current.set(baseTypeId, support);
        setDraftSupport(support);
        setAppliedSupport(support);
        setAppliedFilters(nextFilters);
        setPage(1);
        setRevision((v) => v + 1);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setAppliedFilters(nextFilters);
        setPage(1);
      });
  }, [types, draftFilters.evaluationTypeId, draftSupport]);

  const handleRefresh = useCallback(() => {
    if (lookupError || types.length === 0) {
      setLookupRevision((v) => v + 1);
    }
    setRevision((v) => v + 1);
  }, [lookupError, types.length]);

  const handleExportExcel = useCallback(async () => {
    if (!total || exportController.current) return;
    const controller = new AbortController();
    exportController.current = controller;
    setExportState("loading");
    try {
      const exportedCount = await kpiReportApi.exportExcel(appliedPayload, controller.signal);
      if (controller.signal.aborted) return;
      if (exportedCount > 0) {
        setExportState("complete");
        showToast(
          "success",
          `Đã xuất ${exportedCount.toLocaleString("vi-VN")} nhân sự ra file Excel.`,
          "kpi-report-export-ok",
        );
      } else {
        setExportState("idle");
        showToast("info", "Không có dữ liệu phù hợp để xuất Excel.", "kpi-report-export-empty");
      }
    } catch (cause: unknown) {
      if (!controller.signal.aborted && !isAbortError(cause)) {
        setExportState("idle");
        showToast(
          "error",
          getErrorMessage(cause, "Chưa xuất được file Excel. Vui lòng thử lại."),
          "kpi-report-export-err",
        );
      }
    } finally {
      if (exportController.current === controller) exportController.current = null;
    }
  }, [appliedPayload, showToast, total]);

  const exporting = exportState === "loading";

  const applyFilterPatch = useCallback((patch: Partial<KpiReportFilters>) => {
    resetController.current?.abort();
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
        onRemove: () =>
          applyFilterPatch({ periodType: "", fromValue: "", toValue: "" }),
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

  const columns: TableColumn<ReportTableRow>[] = useMemo(
    () => [
      {
        key: "systemsCode",
        header: "Mã HT",
        width: pixel(92),
        renderCell: (item) => (
          <span
            className="block truncate font-mono text-xs font-semibold tabular-nums text-secondary"
            title={item.systemsCode || undefined}
          >
            {item.systemsCode || "—"}
          </span>
        ),
      },
      {
        key: "fullName",
        header: "Nhân viên",
        width: proportional(1.8, { minWidth: 160 }),
        renderCell: (item) => <UserIdentityCell name={item.fullName} size="sm" />,
      },
      {
        key: "companyName",
        header: "Công ty",
        width: pixel(114),
        renderCell: (item) => {
          const companyCode = item.companyName?.trim() ?? "";
          const companyKey = companyCode.toUpperCase();
          const companyInfo =
            companyByCodeOrId.get(String(item.companyId ?? "")) ??
            (companyKey ? companyByCodeOrId.get(companyKey) : undefined);
          return (
            <CompanyChip
              companyCode={companyCode || null}
              companyName={companyInfo?.companyName || companyCode || null}
            />
          );
        },
      },
      {
        key: "departmentName",
        header: "Phòng ban",
        width: proportional(1.3, { minWidth: 124 }),
        renderCell: (item) => (
          <span
            className="block min-w-0 truncate text-sm text-primary"
            title={item.departmentName || undefined}
          >
            {item.departmentName || "—"}
          </span>
        ),
      },
      {
        key: "jobPositionName",
        header: "Chức vụ",
        width: proportional(1.5, { minWidth: 128 }),
        renderCell: (item) =>
          item.jobPositionName?.length ? (
            <div className="flex min-w-0 flex-wrap gap-1">
              {item.jobPositionName.map((position) => (
                <TagBadge
                  key={position}
                  label={position}
                  tone={roleBadgeTone(position)}
                />
              ))}
            </div>
          ) : (
            <span className="text-sm text-secondary">—</span>
          ),
      },
      {
        key: "evaluationCount",
        header: "Số kỳ",
        headerIcon: false,
        width: pixel(74),
        align: "center",
        renderCell: (item) => (
          <TagBadge label={String(item.evaluationCount)} tone="blue" />
        ),
      },
      {
        key: "evaluationTypeNames",
        header: "Loại bản đánh giá",
        width: proportional(1.4, { minWidth: 126 }),
        renderCell: (item) => {
          const text = (item.evaluationTypeNames ?? []).join(", ") || "—";
          return (
            <span className="block min-w-0 truncate text-sm text-secondary" title={text}>
              {text}
            </span>
          );
        },
      },
      {
        key: "scoreAvg",
        header: "Điểm TB",
        width: pixel(126),
        align: "end",
        renderCell: (item) => {
          const hasScore = Number.isFinite(item.scoreAvg);
          const score = hasScore ? item.scoreAvg : 0;
          const scorePercent = hasScore ? Math.max(0, Math.min(100, score)) : 0;
          const tier = hasScore ? scoreTierOf(scorePercent) : null;

          return (
            <div className="flex shrink-0 items-center justify-end gap-1.5">
              {tier ? (
                <div
                  className="hidden h-1.5 w-10 shrink-0 overflow-hidden rounded-full bg-track xl:block"
                  role="progressbar"
                  aria-valuenow={Math.round(scorePercent)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Điểm trung bình ${formatScore(score)} trên 100`}
                >
                  <div
                    className={`h-full rounded-full ${tier.barClass}`}
                    style={{ width: `${scorePercent}%` }}
                  />
                </div>
              ) : null}
              <strong
                className={`min-w-10 text-right text-sm font-bold tabular-nums ${
                  tier ? tier.textClass : "text-secondary"
                }`}
              >
                {hasScore ? formatScore(score) : "—"}
              </strong>
            </div>
          );
        },
      },
      {
        key: "actions",
        header: "Thao tác",
        width: pixel(92),
        align: "end",
        headerIcon: false,
        renderCell: (item) => (
          <AppButton
            label="Xem"
            variant="secondary"
            size="sm"
            onClick={() => setSelectedRow(item)}
          />
        ),
      },
    ],
    [companyByCodeOrId],
  );

  const selectedCompanyFullName = selectedRow
    ? companyByCodeOrId.get(String(selectedRow.companyId ?? ""))?.companyName ||
      (selectedRow.companyName
        ? companyByCodeOrId.get(selectedRow.companyName.toUpperCase())?.companyName
        : undefined)
    : undefined;

  return (
    <PageFrame>
      <PageHeader
        artwork="summary"
        title="Báo cáo KPI nhân sự"
        description={scopeSummary}
        icon={<BarChart3 className="h-5 w-5" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <AppButton
              label={
                exportState === "loading"
                  ? "Đang xuất…"
                  : exportState === "complete"
                    ? "Đã xuất"
                    : "Xuất Excel"
              }
              variant={total && total > 0 ? "primary" : "secondary"}
              size="sm"
              icon={
                exportState === "complete" ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Download className="h-4 w-4" />
                )
              }
              isLoading={exporting}
              isDisabled={loading || !total || exporting}
              onClick={() => void handleExportExcel()}
            />
            <AppButton
              label="Làm mới"
              variant="secondary"
              size="sm"
              icon={<RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />}
              isDisabled={loading || lookupBusy}
              onClick={handleRefresh}
            />
          </div>
        }
      />

      {lookupError ? (
        <InlineErrorBanner
          title="Chưa tải đủ dữ liệu bộ lọc"
          message={lookupError}
          onRetry={() => setLookupRevision((v) => v + 1)}
        />
      ) : null}

      <FilterBar
        primaryControls={
          <>
            <div className="w-full sm:min-w-[165px] sm:flex-[1.3]">
              <AppSelect
                label="Loại đánh giá"
                placeholder="Chọn loại đánh giá"
                options={typeSelectOptions}
                value={draftFilters.evaluationTypeId}
                isRequired
                hasClear={false}
                isDisabled={lookupBusy}
                onChange={(value) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    evaluationTypeId: value,
                    periodType: value ? prev.periodType : "",
                    fromValue: value ? prev.fromValue : "",
                    toValue: value ? prev.toValue : "",
                  }))
                }
              />
            </div>
            <div className="w-full sm:w-[140px]">
              <AppSelect
                label="Bản đánh giá theo"
                placeholder="Tất cả"
                options={periodTypeOptions}
                value={draftFilters.periodType}
                isDisabled={!draftFilters.evaluationTypeId || supportBusy}
                onChange={(value) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    periodType: value,
                    fromValue: "",
                    toValue: "",
                  }))
                }
              />
            </div>
            <div className="w-full sm:w-[130px]">
              <AppSelect
                label="Từ"
                placeholder="Từ mốc"
                options={periodRangeOptions}
                value={draftFilters.fromValue}
                isDisabled={!draftFilters.periodType || supportBusy}
                error={invalidRange ? "Mốc Từ lớn hơn mốc Đến" : undefined}
                onChange={(value) =>
                  setDraftFilters((prev) => ({ ...prev, fromValue: value }))
                }
              />
            </div>
            <div className="w-full sm:w-[130px]">
              <AppSelect
                label="Đến"
                placeholder="Đến mốc"
                options={periodRangeOptions}
                value={draftFilters.toValue}
                isDisabled={!draftFilters.periodType || supportBusy}
                error={invalidRange ? "Mốc Đến nhỏ hơn mốc Từ" : undefined}
                onChange={(value) =>
                  setDraftFilters((prev) => ({ ...prev, toValue: value }))
                }
              />
            </div>
          </>
        }
        advancedControls={
          <>
            <AppTextInput
              label="Tìm kiếm nhân sự"
              placeholder="Tên nhân viên hoặc Mã HT…"
              value={draftFilters.keyword}
              startIcon="search"
              hasClear
              onEnter={handleApplyFilters}
              onChange={(value) =>
                setDraftFilters((prev) => ({ ...prev, keyword: value }))
              }
            />
            <AppSelect
              label="Công ty"
              placeholder="Tất cả công ty"
              options={companySelectOptions}
              value={draftFilters.companyId}
              isDisabled={lookupBusy}
              onChange={(value) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  companyId: value,
                  departmentId: "",
                }))
              }
            />
            <AppSelect
              label="Phòng ban"
              placeholder={
                draftFilters.companyId ? "Tất cả phòng ban" : "Chọn công ty trước"
              }
              options={departmentSelectOptions}
              value={draftFilters.departmentId}
              isDisabled={!draftFilters.companyId || deptBusy}
              onChange={(value) =>
                setDraftFilters((prev) => ({ ...prev, departmentId: value }))
              }
            />
            <AppSelect
              label="Chức vụ"
              placeholder="Tất cả chức vụ"
              options={jobSelectOptions}
              value={draftFilters.jobPositionId}
              isDisabled={lookupBusy}
              onChange={(value) =>
                setDraftFilters((prev) => ({ ...prev, jobPositionId: value }))
              }
            />
          </>
        }
        defaultAdvancedOpen={false}
        advancedActiveCount={advancedActiveCount}
        chips={activeChips}
        onApply={handleApplyFilters}
        onReset={
          hasSecondaryFilters ||
          hasAppliedSecondaryFilters ||
          draftFilters.evaluationTypeId !== defaultTypeIdRef.current
            ? handleResetFilters
            : undefined
        }
        applyLabel="Lọc"
        isDirty={hasPendingChanges}
        isApplyDisabled={invalidRange || supportBusy || !draftFilters.evaluationTypeId}
      />

      {invalidRange ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-error bg-error-muted px-4 py-2 text-sm text-error"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Mốc <strong>Từ ({draftFilters.fromValue})</strong> không được lớn hơn mốc{" "}
            <strong>Đến ({draftFilters.toValue})</strong>.
          </span>
        </div>
      ) : null}

      <DataTable
        data={rows}
        columns={columns}
        idKey="_rowKey"
        isLoading={loading}
        error={error || null}
        isUnauthorized={isUnauthorized}
        loginNextPath="/hr/reports"
        onRetry={handleRefresh}
        headerSlot={
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 shadow-sm">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
              <div className="flex items-center gap-2 shrink-0">
                <BarChart3 className="h-4 w-4 text-accent" aria-hidden="true" />
                <span className="text-sm font-semibold text-primary">
                  Báo cáo KPI
                </span>
                {total !== null ? (
                  <TagBadge label={`${total.toLocaleString("vi-VN")} nhân sự`} tone="blue" />
                ) : null}
              </div>

              {items.length > 0 ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-l border-border pl-3 text-xs tabular-nums text-secondary">
                  <span>
                    Điểm TB trang:{" "}
                    <strong
                      className={`font-bold ${
                        pageAvgScoreTier ? pageAvgScoreTier.textClass : "text-primary"
                      }`}
                    >
                      {pageMetrics.avgScore !== null ? formatScore(pageMetrics.avgScore) : "—"}
                    </strong>
                    {pageAvgScoreTier ? (
                      <span className="ml-1 text-secondary">({pageAvgScoreTier.label})</span>
                    ) : null}
                  </span>
                  <span>
                    Số kỳ TB:{" "}
                    <strong className="font-semibold text-primary">
                      {pageMetrics.avgCount !== null ? pageMetrics.avgCount.toFixed(1) : "—"}
                    </strong>
                  </span>
                  <span>
                    Đơn vị:{" "}
                    <strong className="font-semibold text-primary">
                      {pageMetrics.uniqueUnits} công ty
                    </strong>
                  </span>
                </div>
              ) : null}
            </div>
            <span className="max-w-full truncate text-xs text-secondary" title={scopeSummary}>
              {hasPendingChanges
                ? "Bộ lọc đã thay đổi — bấm Lọc để cập nhật."
                : scopeSummary}
            </span>
          </div>
        }
        emptyTitle="Không có dữ liệu phù hợp"
        emptyDescription={
          appliedFilters.evaluationTypeId
            ? "Không tìm thấy bản ghi KPI nào khớp bộ lọc hiện tại. Hãy nới rộng khoảng thời gian hoặc xóa bớt điều kiện lọc."
            : "Hãy chọn một loại đánh giá ở thanh bộ lọc phía trên để xem báo cáo."
        }
        emptyActions={
          hasSecondaryFilters || hasAppliedSecondaryFilters ? (
            <AppButton
              label="Xóa lọc"
              variant="secondary"
              icon={<RotateCcw className="h-4 w-4" />}
              onClick={handleResetFilters}
            />
          ) : undefined
        }
        pagination={
          total !== null && total > 0
            ? {
                page,
                pageSize,
                totalItems: total,
                pageSizeOptions: [10, 20, 50, 100],
                itemLabel: "nhân sự",
                onPageChange: setPage,
                onPageSizeChange: (nextSize) => {
                  setPageSize(nextSize);
                  setPage(1);
                },
              }
            : undefined
        }
      />

      <KpiReportDetailDialog
        row={selectedRow}
        companyFullName={selectedCompanyFullName}
        scopeSummary={scopeSummary}
        onClose={() => setSelectedRow(null)}
      />
    </PageFrame>
  );
}
