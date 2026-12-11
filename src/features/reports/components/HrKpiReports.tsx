"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  BackpackIcon,
  BarChartIcon,
  CalendarIcon,
  CheckIcon,
  Component1Icon,
  Cross2Icon,
  DownloadIcon,
  ExclamationTriangleIcon,
  FileTextIcon,
  MagnifyingGlassIcon,
  PersonIcon,
  ReloadIcon,
  ResetIcon,
  StarIcon,
} from "@radix-ui/react-icons";
import { SearchableSelect, type SearchableSelectOption } from "@/components/ui/SearchableSelect";
import { Pagination } from "@/components/ui/Pagination";
import { notify } from "@/components/ui/Toaster";
import { companyLogos } from "@/features/company/companyLogos";
import type { CompanyDto } from "@/features/company/types";
import { evaluationTypeOptions, requestMessage } from "@/features/evaluation/evaluationDisplay";
import type { EvaluationTypeOption } from "@/features/evaluation/types";
import type { DepartmentDto } from "@/features/department/types";
import type { JobPosition } from "@/features/user/types";
import {
  buildKpiReportFiltersPayload,
  buildPeriodRangeOptions,
  buildSupportedPeriodTypeOptions,
  employeeInitials,
  EMPTY_REPORT_FILTERS,
  formatScore,
  isInvalidPeriodRange,
  PERIOD_TYPE_LABELS,
  PeriodType,
  scoreTierOf,
  type KpiReportFilters,
  type KpiReportItemDto,
  type KpiReportResponse,
  type PeriodSupportDto,
} from "../types";
import { kpiReportApi } from "../services/kpiReportApi";
import { KpiReportDetailDialog } from "./KpiReportDetailDialog";
import "./HrKpiReports.css";

const ROLE_PALETTE_COUNT = 5;

function roleTone(roleName: string): number {
  let hash = 0;
  for (let i = 0; i < roleName.length; i += 1) {
    hash = (hash * 31 + roleName.charCodeAt(i)) >>> 0;
  }
  return hash % ROLE_PALETTE_COUNT;
}

function roleIcon(roleName: string) {
  const lower = roleName.toLocaleLowerCase("vi");
  if (lower.includes("cấp cao")) return <StarIcon aria-hidden="true" />;
  if (lower.includes("quản lý")) return <BackpackIcon aria-hidden="true" />;
  return <PersonIcon aria-hidden="true" />;
}

export function HrKpiReports() {
  const [types, setTypes] = useState<EvaluationTypeOption[]>([]);
  const [companies, setCompanies] = useState<CompanyDto[]>([]);
  const [departments, setDepartments] = useState<DepartmentDto[]>([]);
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
  const [report, setReport] = useState<KpiReportResponse | null>(null);
  const [selectedRow, setSelectedRow] = useState<KpiReportItemDto | null>(null);

  const [exportState, setExportState] = useState<"idle" | "loading" | "complete">("idle");
  const [supportError, setSupportError] = useState("");
  const [supportRetryKey, setSupportRetryKey] = useState(0);
  const exportController = useRef<AbortController | null>(null);
  const supportCacheRef = useRef<Map<string, PeriodSupportDto>>(new Map());
  const defaultTypeIdRef = useRef("");
  const defaultInitializedRef = useRef(false);
  const pendingResetApplyRef = useRef<KpiReportFilters | null>(null);
  const appliedTypeIdRef = useRef("");
  const appliedSupportRef = useRef<PeriodSupportDto | null>(null);
  appliedTypeIdRef.current = appliedFilters.evaluationTypeId;
  appliedSupportRef.current = appliedSupport;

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

      const parsedTypes =
        typeResult.status === "fulfilled" ? evaluationTypeOptions(typeResult.value) : [];
      const parsedCompanies = companyResult.status === "fulfilled" ? companyResult.value : [];
      const parsedJobs = jobResult.status === "fulfilled" ? jobResult.value : [];

      setTypes(parsedTypes);
      setCompanies(parsedCompanies);
      setJobPositions(parsedJobs);

      const firstFailed = [typeResult, companyResult, jobResult].find(
        (res) => res.status === "rejected",
      );
      if (firstFailed?.status === "rejected") {
        setLookupError(
          requestMessage(firstFailed.reason, "Chưa tải đủ dữ liệu bộ lọc. Vui lòng thử làm mới."),
        );
      }

      const defaultTypeId = parsedTypes[0]?.id ?? "";
      defaultTypeIdRef.current = defaultTypeId;

      if (defaultTypeId && !defaultInitializedRef.current) {
        defaultInitializedRef.current = true;
        setSupportError("");
        let initialSupport = supportCacheRef.current.get(defaultTypeId) ?? null;
        if (!initialSupport) {
          try {
            initialSupport = await kpiReportApi.getPeriodsSupport(defaultTypeId, controller.signal);
            if (!controller.signal.aborted && initialSupport) {
              supportCacheRef.current.set(defaultTypeId, initialSupport);
            }
          } catch (cause: unknown) {
            if (!controller.signal.aborted) {
              setSupportError(
                requestMessage(cause, "Không tải được loại kỳ hỗ trợ cho biểu mẫu này."),
              );
            }
            initialSupport = null;
          }
        }
        if (controller.signal.aborted) return;

        const initialFilters: KpiReportFilters = {
          ...EMPTY_REPORT_FILTERS,
          evaluationTypeId: defaultTypeId,
        };
        appliedTypeIdRef.current = defaultTypeId;
        appliedSupportRef.current = initialSupport;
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

  // 2. Load periods support when user changes Evaluation Type (reuses cache to avoid duplicate call on mount)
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
        appliedTypeIdRef.current = pendingReset.evaluationTypeId;
        appliedSupportRef.current = support;
        setAppliedSupport(support);
        setAppliedFilters(pendingReset);
        setPage(1);
        setRevision((v) => v + 1);
      } else if (appliedTypeIdRef.current === typeId && !appliedSupportRef.current) {
        appliedSupportRef.current = support;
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
        if (controller.signal.aborted) return;
        const message = requestMessage(cause, "Không tải được loại kỳ hỗ trợ cho biểu mẫu này.");
        pendingResetApplyRef.current = null;
        setDraftSupport(null);
        setDraftFilters((prev) =>
          prev.periodType || prev.fromValue || prev.toValue
            ? { ...prev, periodType: "", fromValue: "", toValue: "" }
            : prev,
        );
        setSupportError(message);
        notify("error", message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setSupportBusy(false);
      });

    return () => controller.abort();
  }, [initialized, draftFilters.evaluationTypeId, supportRetryKey]);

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
        if (!controller.signal.aborted) setDepartments(rows);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setDepartments([]);
        notify("error", requestMessage(cause, "Không tải được danh sách phòng ban."));
      })
      .finally(() => {
        if (!controller.signal.aborted) setDeptBusy(false);
      });

    return () => controller.abort();
  }, [draftFilters.companyId]);

  // 4. Fetch paginated KPI report whenever applied filters, page, pageSize, or revision change
  const appliedFilterPayload = useMemo(
    () => buildKpiReportFiltersPayload(appliedFilters, appliedSupport),
    [appliedFilters, appliedSupport],
  );
  const appliedPayload = useMemo(
    () => ({ ...appliedFilterPayload, IsExportAll: false, Page: page, PageSize: pageSize }),
    [appliedFilterPayload, page, pageSize],
  );

  const blockedSupportError = !appliedSupport ? supportError : "";
  const awaitingSupport = Boolean(appliedFilters.evaluationTypeId && !appliedSupport && !blockedSupportError);

  useEffect(() => {
    if (!initialized) return;
    if (!appliedFilters.evaluationTypeId) {
      setReport({ total: 0, page: 1, pageSize, items: [] });
      setLoading(false);
      setError("");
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
        if (controller.signal.aborted) return;
        setReport(null);
        setError(requestMessage(cause, "Chưa tải được dữ liệu báo cáo KPI. Vui lòng thử lại."));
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
    page,
    pageSize,
    revision,
  ]);

  useEffect(
    () => () => {
      exportController.current?.abort();
    },
    [],
  );

  useEffect(() => {
    if (exportState !== "complete") return;
    const timer = setTimeout(() => setExportState("idle"), 1400);
    return () => clearTimeout(timer);
  }, [exportState]);

  // Derived option lists
  const typeSelectOptions: SearchableSelectOption[] = useMemo(
    () => types.map((t) => ({ id: t.id, name: t.name })),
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

  const companySelectOptions: SearchableSelectOption[] = useMemo(
    () =>
      companies.map((c) => ({
        id: String(c.id),
        name: c.companyName.trim(),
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

  const departmentSelectOptions: SearchableSelectOption[] = useMemo(
    () => departments.map((d) => ({ id: String(d.id), name: d.name.trim() })),
    [departments],
  );

  const jobSelectOptions: SearchableSelectOption[] = useMemo(
    () => jobPositions.map((j) => ({ id: String(j.id), name: j.name.trim() })),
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

  // Active applied scope summary
  const activeTypeName =
    types.find((t) => t.id === appliedFilters.evaluationTypeId)?.name ?? "Chưa chọn loại đánh giá";
  const activeCompanyName = appliedFilters.companyId
    ? companies.find((c) => String(c.id) === appliedFilters.companyId)?.companyName ?? "1 công ty"
    : "Tất cả công ty";
  const activePeriodLabel = useMemo(() => {
    if (!appliedFilters.periodType) return "Tất cả loại kỳ";
    const modeLabel = PERIOD_TYPE_LABELS[Number(appliedFilters.periodType) as PeriodType] ?? "Kỳ";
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

  // Page summary metrics (computed strictly from real API results)
  const items = useMemo(() => report?.items ?? [], [report]);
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

  // Handlers
  function handleApplyFilters(event: FormEvent) {
    event.preventDefault();
    pendingResetApplyRef.current = null;
    if (!draftFilters.evaluationTypeId) {
      notify("warning", "Vui lòng chọn loại đánh giá trước khi lọc báo cáo.");
      return;
    }
    if (invalidRange) {
      notify("warning", "Khoảng thời gian chưa hợp lệ: mốc 'Từ' phải nhỏ hơn hoặc bằng mốc 'Đến'.");
      return;
    }
    if (supportBusy || !draftSupport) {
      if (!supportBusy && supportError) {
        notify("warning", supportError);
      }
      return;
    }
    const normalized: KpiReportFilters = { ...draftFilters, keyword: draftFilters.keyword.trim() };
    setDraftFilters(normalized);
    setAppliedFilters(normalized);
    setAppliedSupport(draftSupport);
    setPage(1);
    setRevision((v) => v + 1);
  }

  function handleResetFilters() {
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
  }

  function handleRefresh() {
    if (lookupError || types.length === 0) {
      setLookupRevision((v) => v + 1);
    }
    if (draftFilters.evaluationTypeId && (!draftSupport || !appliedSupport || supportError)) {
      setSupportRetryKey((v) => v + 1);
    }
    setRevision((v) => v + 1);
  }

  async function handleExportExcel() {
    if (error || !total || exportController.current) return;
    const controller = new AbortController();
    exportController.current = controller;
    setExportState("loading");
    try {
      const exportedCount = await kpiReportApi.exportExcel(appliedPayload, controller.signal);
      if (controller.signal.aborted) return;
      if (exportedCount > 0) {
        setExportState("complete");
        notify("success", `Đã xuất ${exportedCount.toLocaleString("vi-VN")} nhân sự ra file Excel.`);
      } else {
        setExportState("idle");
        notify("info", "Không có dữ liệu phù hợp để xuất Excel.");
      }
    } catch (cause: unknown) {
      if (!controller.signal.aborted) {
        setExportState("idle");
        notify("error", requestMessage(cause, "Chưa xuất được file Excel. Vui lòng thử lại."));
      }
    } finally {
      if (exportController.current === controller) exportController.current = null;
    }
  }

  const exporting = exportState === "loading";

  const selectedCompanyFullName = selectedRow
    ? companyByCodeOrId.get(String(selectedRow.companyId ?? ""))?.companyName ||
      (selectedRow.companyName
        ? companyByCodeOrId.get(selectedRow.companyName.toUpperCase())?.companyName
        : undefined)
    : undefined;

  return (
    <div className="hr-reports__page">
      <header className="hr-reports__hero">
        <div className="hr-reports__heroCopy">
          <h1>Báo cáo KPI nhân sự</h1>
          <p title={scopeSummary}>{scopeSummary}</p>
        </div>

        <div className="hr-reports__heroActions">
          <button
            type="button"
            className="hr-reports__btn hr-reports__export"
            data-ready={Boolean(!error && total && total > 0)}
            data-state={exportState}
            aria-busy={exporting}
            disabled={loading || Boolean(error) || !total || exporting}
            onClick={handleExportExcel}
          >
            <span className="hr-reports__exportGlyph" aria-hidden="true">
              <DownloadIcon />
              <CheckIcon />
            </span>
            <span>
              {exportState === "loading"
                ? "Đang xuất…"
                : exportState === "complete"
                  ? "Đã xuất"
                  : "Xuất Excel"}
            </span>
          </button>

          <button
            type="button"
            className="hr-reports__refresh"
            aria-label="Làm mới dữ liệu báo cáo"
            title="Làm mới"
            disabled={loading || lookupBusy}
            onClick={handleRefresh}
          >
            <ReloadIcon className={loading ? "hr-reports__spinning" : undefined} aria-hidden="true" />
          </button>
        </div>
      </header>

      <section className="hr-reports__filters" aria-label="Bộ lọc báo cáo KPI">
        <form onSubmit={handleApplyFilters} noValidate>
          <div className="hr-reports__filterGrid">
            <div className="hr-reports__field">
              <label htmlFor="report-evaluation-type">Loại đánh giá</label>
              <SearchableSelect
                id="report-evaluation-type"
                label="Loại đánh giá"
                placeholder="Chọn loại đánh giá"
                options={typeSelectOptions}
                value={draftFilters.evaluationTypeId}
                loading={lookupBusy}
                required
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

            <div className="hr-reports__field">
              <label htmlFor="report-period-type">Bản đánh giá theo</label>
              <SearchableSelect
                id="report-period-type"
                label="Bản đánh giá theo"
                placeholder="Tất cả"
                options={periodTypeOptions}
                value={draftFilters.periodType}
                disabled={!draftFilters.evaluationTypeId || supportBusy}
                loading={supportBusy}
                emptyMessage="Không có loại kỳ hỗ trợ"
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

            <div className="hr-reports__field">
              <label htmlFor="report-from-period">Từ</label>
              <SearchableSelect
                id="report-from-period"
                label="Từ kỳ"
                placeholder="Chọn mốc bắt đầu"
                options={periodRangeOptions}
                value={draftFilters.fromValue}
                disabled={!draftFilters.periodType || supportBusy}
                invalid={invalidRange}
                onChange={(value) =>
                  setDraftFilters((prev) => ({ ...prev, fromValue: value }))
                }
              />
            </div>

            <div className="hr-reports__field">
              <label htmlFor="report-to-period">Đến</label>
              <SearchableSelect
                id="report-to-period"
                label="Đến kỳ"
                placeholder="Chọn mốc kết thúc"
                options={periodRangeOptions}
                value={draftFilters.toValue}
                disabled={!draftFilters.periodType || supportBusy}
                invalid={invalidRange}
                onChange={(value) =>
                  setDraftFilters((prev) => ({ ...prev, toValue: value }))
                }
              />
            </div>

            <div className="hr-reports__field">
              <label htmlFor="report-keyword">Tìm kiếm nhân sự</label>
              <div className="hr-reports__searchWrap">
                <MagnifyingGlassIcon className="hr-reports__searchIcon" aria-hidden="true" />
                <input
                  id="report-keyword"
                  type="text"
                  className="hr-reports__searchInput"
                  placeholder="Tên nhân viên hoặc Mã HT…"
                  value={draftFilters.keyword}
                  onChange={(event) =>
                    setDraftFilters((prev) => ({ ...prev, keyword: event.target.value }))
                  }
                />
                {draftFilters.keyword ? (
                  <button
                    type="button"
                    className="hr-reports__searchClear"
                    aria-label="Xóa từ khóa tìm kiếm"
                    onClick={() => setDraftFilters((prev) => ({ ...prev, keyword: "" }))}
                  >
                    <Cross2Icon aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>

            <div className="hr-reports__field">
              <label htmlFor="report-company">Công ty</label>
              <SearchableSelect
                id="report-company"
                label="Công ty"
                placeholder="Tất cả công ty"
                options={companySelectOptions}
                value={draftFilters.companyId}
                loading={lookupBusy}
                onChange={(value) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    companyId: value,
                    departmentId: "",
                  }))
                }
              />
            </div>

            <div className="hr-reports__field">
              <label htmlFor="report-department">Phòng ban</label>
              <SearchableSelect
                id="report-department"
                label="Phòng ban"
                placeholder={
                  draftFilters.companyId ? "Tất cả phòng ban" : "Chọn công ty trước"
                }
                options={departmentSelectOptions}
                value={draftFilters.departmentId}
                disabled={!draftFilters.companyId || deptBusy}
                loading={deptBusy}
                onChange={(value) =>
                  setDraftFilters((prev) => ({ ...prev, departmentId: value }))
                }
              />
            </div>

            <div className="hr-reports__field">
              <label htmlFor="report-job-position">Chức vụ</label>
              <SearchableSelect
                id="report-job-position"
                label="Chức vụ"
                placeholder="Tất cả chức vụ"
                options={jobSelectOptions}
                value={draftFilters.jobPositionId}
                loading={lookupBusy}
                onChange={(value) =>
                  setDraftFilters((prev) => ({ ...prev, jobPositionId: value }))
                }
              />
            </div>
          </div>

          {invalidRange ? (
            <p className="hr-reports__validationError" role="alert">
              <ExclamationTriangleIcon aria-hidden="true" />
              Mốc <strong>Từ ({draftFilters.fromValue})</strong> không được lớn hơn mốc{" "}
              <strong>Đến ({draftFilters.toValue})</strong>.
            </p>
          ) : null}

          {lookupError ? (
            <div className="hr-reports__validationError" role="alert">
              <ExclamationTriangleIcon aria-hidden="true" />
              <span>{lookupError}</span>
              <button
                type="button"
                className="hr-reports__inlineRetry"
                disabled={lookupBusy}
                onClick={() => setLookupRevision((v) => v + 1)}
              >
                Thử lại
              </button>
            </div>
          ) : null}

          <div className="hr-reports__filterFooter">
            <p className="hr-reports__filterHint">
              {hasPendingChanges
                ? "Bộ lọc đã thay đổi — bấm Lọc để cập nhật."
                : scopeSummary}
            </p>
            <div className="hr-reports__filterActions">
              <button
                type="button"
                className="hr-reports__btn hr-reports__btn--sm"
                disabled={
                  !hasSecondaryFilters &&
                  !hasAppliedSecondaryFilters &&
                  draftFilters.evaluationTypeId === defaultTypeIdRef.current &&
                  appliedFilters.evaluationTypeId === defaultTypeIdRef.current
                }
                onClick={handleResetFilters}
              >
                <ResetIcon aria-hidden="true" />
                Xóa lọc
              </button>
              <button
                type="submit"
                className="hr-reports__btn hr-reports__btn--sm hr-reports__btn--primary"
                disabled={
                  invalidRange ||
                  supportBusy ||
                  !draftFilters.evaluationTypeId ||
                  !draftSupport
                }
              >
                <MagnifyingGlassIcon aria-hidden="true" />
                <span>Lọc</span>
                {hasPendingChanges ? <span className="hr-reports__pendingDot" aria-hidden="true" /> : null}
              </button>
            </div>
          </div>
        </form>
      </section>

      <section className="hr-reports__results" aria-label="Kết quả báo cáo KPI">
        <div className="hr-reports__resultsHeader">
          <h2>
            <BarChartIcon aria-hidden="true" />
            Danh sách báo cáo KPI
            <span>{total !== null ? total.toLocaleString("vi-VN") : "—"}</span>
          </h2>

          <div className="hr-reports__inlineMetrics" aria-label="Tóm tắt trang hiện tại">
            <span>
              Điểm TB trang: <strong>{pageMetrics.avgScore !== null ? formatScore(pageMetrics.avgScore) : "—"}</strong>
            </span>
            <span>
              Số kỳ TB: <strong>{pageMetrics.avgCount !== null ? `${pageMetrics.avgCount.toFixed(1)}` : "—"}</strong>
            </span>
            <span>
              Đơn vị: <strong>{items.length ? `${pageMetrics.uniqueUnits} công ty` : "—"}</strong>
            </span>
          </div>
        </div>

        {error ? (
          <div className="hr-reports__state" role="alert">
            <ExclamationTriangleIcon aria-hidden="true" />
            <h3>Không tải được báo cáo KPI</h3>
            <p>{error}</p>
            <button type="button" className="hr-reports__btn" onClick={handleRefresh}>
              <ReloadIcon aria-hidden="true" />
              Thử lại
            </button>
          </div>
        ) : !report && loading ? (
          <div className="hr-reports__skeletonList" role="status" aria-busy="true">
            <span className="hr-reports__srOnly">Đang tải dữ liệu báo cáo KPI…</span>
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="hr-reports__skeletonRow">
                <span className="hr-reports__skeletonCell hr-reports__skeletonCell--code" />
                <span className="hr-reports__skeletonCell hr-reports__skeletonCell--name" />
                <span className="hr-reports__skeletonCell hr-reports__skeletonCell--company" />
                <span className="hr-reports__skeletonCell hr-reports__skeletonCell--dept" />
                <span className="hr-reports__skeletonCell hr-reports__skeletonCell--score" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="hr-reports__state">
            <FileTextIcon aria-hidden="true" />
            <h3>Không có dữ liệu phù hợp</h3>
            <p>
              {appliedFilters.evaluationTypeId
                ? "Không tìm thấy bản ghi KPI nào khớp bộ lọc hiện tại. Hãy nới rộng khoảng thời gian hoặc xóa bớt điều kiện lọc."
                : "Hãy chọn một loại đánh giá ở thanh bộ lọc phía trên để xem báo cáo."}
            </p>
            {hasSecondaryFilters || hasAppliedSecondaryFilters ? (
              <button type="button" className="hr-reports__btn" onClick={handleResetFilters}>
                <ResetIcon aria-hidden="true" />
                Xóa lọc
              </button>
            ) : null}
          </div>
        ) : (
          <div className="hr-reports__tableWrap" aria-busy={loading}>
            <table className="hr-reports__table">
              <thead>
                <tr>
                  <th scope="col">Mã HT</th>
                  <th scope="col">
                    <span className="hr-reports__colLabel">
                      <PersonIcon aria-hidden="true" />
                      Nhân viên
                    </span>
                  </th>
                  <th scope="col">
                    <span className="hr-reports__colLabel">
                      <Component1Icon aria-hidden="true" />
                      Công ty
                    </span>
                  </th>
                  <th scope="col">Phòng ban</th>
                  <th scope="col">Chức vụ</th>
                  <th scope="col" className="hr-reports__colCenter">
                    <span className="hr-reports__colLabel">
                      <CalendarIcon aria-hidden="true" />
                      Số kỳ
                    </span>
                  </th>
                  <th scope="col">Loại bản đánh giá</th>
                  <th scope="col" className="hr-reports__colRight">
                    Điểm TB
                  </th>
                  <th scope="col" className="hr-reports__colRight">
                    <span className="hr-reports__srOnly">Thao tác</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => {
                  const hasScore = Number.isFinite(item.scoreAvg);
                  const score = hasScore ? item.scoreAvg : 0;
                  const scorePercent = hasScore ? Math.max(0, Math.min(100, score)) : 0;
                  const tier = hasScore ? scoreTierOf(scorePercent).tier : undefined;
                  const companyCode = item.companyName?.trim() ?? "";
                  const companyKey = companyCode.toUpperCase();
                  const companyInfo =
                    companyByCodeOrId.get(String(item.companyId ?? "")) ??
                    (companyKey ? companyByCodeOrId.get(companyKey) : undefined);
                  const logoSrc = companyLogos[companyKey] ?? "/brand/deoca-icon.svg";

                  return (
                    <tr
                      key={`${item.userId}-${item.companyId ?? "x"}-${item.departmentName ?? ""}-${index}`}
                    >
                      <td data-label="Mã HT">
                        <span className="hr-reports__code">{item.systemsCode || "—"}</span>
                      </td>
                      <td data-label="Nhân viên">
                        <div className="hr-reports__personCell">
                          <span className="hr-reports__avatar" aria-hidden="true">
                            {employeeInitials(item.fullName)}
                          </span>
                          <strong className="hr-reports__personName">{item.fullName}</strong>
                        </div>
                      </td>
                      <td data-label="Công ty">
                        <span
                          className="hr-reports__companyBadge"
                          title={companyInfo?.companyName || companyCode}
                        >
                          <Image src={logoSrc} alt="" width={18} height={18} />
                          <strong>{companyCode || "—"}</strong>
                        </span>
                      </td>
                      <td data-label="Phòng ban">
                        <span className="hr-reports__dept">{item.departmentName || "—"}</span>
                      </td>
                      <td data-label="Chức vụ">
                        <div className="hr-reports__tagGroup">
                          {item.jobPositionName?.length ? (
                            item.jobPositionName.map((position) => (
                              <span
                                key={position}
                                className="hr-reports__roleBadge"
                                data-tone={roleTone(position)}
                              >
                                {roleIcon(position)}
                                {position}
                              </span>
                            ))
                          ) : (
                            <span className="hr-reports__muted">—</span>
                          )}
                        </div>
                      </td>
                      <td data-label="Số kỳ" className="hr-reports__colCenter">
                        <span className="hr-reports__countPill">{item.evaluationCount}</span>
                      </td>
                      <td data-label="Loại bản đánh giá">
                        <span className="hr-reports__typeList">
                          {(item.evaluationTypeNames ?? []).join(", ") || "—"}
                        </span>
                      </td>
                      <td data-label="Điểm TB" className="hr-reports__colRight">
                        <div className="hr-reports__scoreCell">
                          {hasScore ? (
                            <div
                              className="hr-reports__scoreTrack"
                              role="progressbar"
                              aria-valuenow={Math.round(scorePercent)}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-label={`Điểm trung bình ${formatScore(score)} trên 100`}
                            >
                              <span data-tier={tier} style={{ width: `${scorePercent}%` }} />
                            </div>
                          ) : null}
                          <strong className="hr-reports__scoreValue" data-tier={tier}>
                            {hasScore ? formatScore(score) : "—"}
                          </strong>
                        </div>
                      </td>
                      <td className="hr-reports__colRight">
                        <button
                          type="button"
                          className="hr-reports__detailBtn"
                          onClick={() => setSelectedRow(item)}
                        >
                          <BarChartIcon aria-hidden="true" />
                          Chi tiết
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          loading={loading}
          error={Boolean(error)}
          itemLabel="nhân sự"
          pageSizeOptions={[10, 20, 50, 100]}
          onPageChange={setPage}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          }}
        />
      </section>

      {selectedRow && (
        <KpiReportDetailDialog
          row={selectedRow}
          filters={appliedFilterPayload}
          companyFullName={selectedCompanyFullName}
          scopeSummary={scopeSummary}
          onClose={() => setSelectedRow(null)}
        />
      )}
    </div>
  );
}
