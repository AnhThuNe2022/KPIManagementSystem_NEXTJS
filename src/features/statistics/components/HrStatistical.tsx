"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  BarChartIcon,
  CheckCircledIcon,
  CrossCircledIcon,
  ExclamationTriangleIcon,
  LayersIcon,
  ReloadIcon,
  ResetIcon,
} from "@radix-ui/react-icons";
import {
  SearchableSelect,
  type SearchableSelectOption,
} from "@/components/ui/SearchableSelect";
import { notify } from "@/components/ui/Toaster";
import { requestMessage } from "@/features/evaluation/evaluationDisplay";
import { statisticsApi } from "../services/statisticsApi";
import {
  buildChartCompanySeries,
  buildCompanyMap,
  buildScoreChartData,
  buildSparklinePath,
  buildStatusChartData,
  computeKpiSummary,
  formatPercent,
  groupCompanyStatusStats,
  pickDefaultPeriodId,
  pickDefaultTypeId,
  projectCompanySeriesForRows,
  rankTopEmployees,
  type ScoreRankStatRow,
  type StatisticalCompanyDto,
  type StatisticalEvaluationTypeDto,
  type StatisticalPeriodDto,
  type StatusStatRow,
  type TopEmployeeStatRow,
} from "../types";
import { ScoreRankCard } from "./ScoreRankCard";
import { StatusProgressCard } from "./StatusProgressCard";
import { TopEmployeeLeaderboard } from "./TopEmployeeLeaderboard";
import "./HrStatistical.css";

type ExportState = "idle" | "loading" | "complete";

function KpiSparkline({
  points,
  accent,
}: {
  points: readonly number[];
  accent: "brand" | "emerald" | "rose" | "cobalt";
}) {
  const uid = useId().replace(/:/g, "");
  const gradId = `stats-spark-${accent}-${uid}`;
  const { linePath, areaPath } = useMemo(
    () => buildSparklinePath(points, 86, 28),
    [points],
  );

  return (
    <svg
      viewBox="0 0 86 28"
      className="hr-stats__sparkline"
      data-accent={accent}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HrStatistical() {
  const [types, setTypes] = useState<StatisticalEvaluationTypeDto[]>([]);
  const [periods, setPeriods] = useState<StatisticalPeriodDto[]>([]);
  const [companies, setCompanies] = useState<StatisticalCompanyDto[]>([]);

  const [selectedTypeId, setSelectedTypeId] = useState("");
  const [selectedPeriodId, setSelectedPeriodId] = useState("");
  const [selectedCompanyIds, setSelectedCompanyIds] = useState<string[]>([]);

  const [initialized, setInitialized] = useState(false);
  const [lookupBusy, setLookupBusy] = useState(true);
  const [periodsBusy, setPeriodsBusy] = useState(false);
  const [statsBusy, setStatsBusy] = useState(false);
  const [topBusy, setTopBusy] = useState(false);
  const [topUpdating, setTopUpdating] = useState(false);

  const [lookupError, setLookupError] = useState("");
  const [statsError, setStatsError] = useState("");

  const [statusRows, setStatusRows] = useState<StatusStatRow[]>([]);
  const [scoreRows, setScoreRows] = useState<ScoreRankStatRow[]>([]);
  const [topRows, setTopRows] = useState<TopEmployeeStatRow[]>([]);

  const [exportStatusState, setExportStatusState] = useState<ExportState>("idle");
  const [exportScoreState, setExportScoreState] = useState<ExportState>("idle");

  const [lookupRevision, setLookupRevision] = useState(0);
  const [statsRevision, setStatsRevision] = useState(0);
  const [loadedStatsKey, setLoadedStatsKey] = useState("");
  const [loadedTopPeriod, setLoadedTopPeriod] = useState("");

  const periodCacheRef = useRef<Map<string, StatisticalPeriodDto[]>>(new Map());
  const defaultTypeIdRef = useRef("");
  const defaultPeriodByTypeRef = useRef<Map<string, string>>(new Map());
  const hasLoadedTopForPeriodRef = useRef("");

  const periodControllerRef = useRef<AbortController | null>(null);
  const exportStatusControllerRef = useRef<AbortController | null>(null);
  const exportScoreControllerRef = useRef<AbortController | null>(null);

  // 1. Initial lookup load (Types, Companies + default type open periods)
  useEffect(() => {
    const controller = new AbortController();
    periodControllerRef.current?.abort();
    periodCacheRef.current.clear();
    defaultPeriodByTypeRef.current.clear();
    setLookupBusy(true);
    setLookupError("");

    Promise.allSettled([
      statisticsApi.getEvaluationTypes(controller.signal),
      statisticsApi.getCompanies(controller.signal),
    ]).then(async ([typeResult, companyResult]) => {
      if (controller.signal.aborted) return;

      const parsedTypes =
        typeResult.status === "fulfilled" ? typeResult.value : [];
      const parsedCompanies =
        companyResult.status === "fulfilled" ? companyResult.value : [];

      setTypes(parsedTypes);
      setCompanies(parsedCompanies);

      const failedResult = [typeResult, companyResult].find(
        (item) => item.status === "rejected",
      );
      if (failedResult?.status === "rejected") {
        setLookupError(
          requestMessage(
            failedResult.reason,
            "Chưa tải đủ dữ liệu bộ lọc. Vui lòng thử làm mới.",
          ),
        );
      }

      const defaultTypeId = pickDefaultTypeId(parsedTypes);
      defaultTypeIdRef.current = defaultTypeId;

      if (!defaultTypeId) {
        setSelectedTypeId("");
        setPeriods([]);
        setSelectedPeriodId("");
        setInitialized(true);
        setLookupBusy(false);
        return;
      }

      try {
        const openPeriods = await statisticsApi.getOpenPeriods(
          defaultTypeId,
          controller.signal,
        );
        if (controller.signal.aborted) return;

        periodCacheRef.current.set(defaultTypeId, openPeriods);
        const defaultPeriodId = pickDefaultPeriodId(openPeriods);
        defaultPeriodByTypeRef.current.set(defaultTypeId, defaultPeriodId);

        setSelectedTypeId(defaultTypeId);
        setPeriods(openPeriods);
        setSelectedPeriodId(defaultPeriodId);
      } catch (cause) {
        if (controller.signal.aborted) return;
        setSelectedTypeId(defaultTypeId);
        setPeriods([]);
        setSelectedPeriodId("");
        setLookupError(
          requestMessage(cause, "Không thể tải danh sách kỳ đánh giá đang mở."),
        );
      } finally {
        if (!controller.signal.aborted) {
          setInitialized(true);
          setLookupBusy(false);
        }
      }
    });

    return () => controller.abort();
  }, [lookupRevision]);

  // 2. Fetch status & score-rank distributions when Period or statsRevision changes
  useEffect(() => {
    if (!initialized) return;

    exportStatusControllerRef.current?.abort();
    exportScoreControllerRef.current?.abort();
    setExportStatusState("idle");
    setExportScoreState("idle");

    if (!selectedPeriodId) {
      setStatusRows([]);
      setScoreRows([]);
      setStatsError("");
      setStatsBusy(false);
      return;
    }

    const controller = new AbortController();
    setStatsBusy(true);
    setStatsError("");

    Promise.allSettled([
      statisticsApi.getReviewByStatus(selectedPeriodId, controller.signal),
      statisticsApi.getReviewByScoreRank(selectedPeriodId, controller.signal),
    ]).then(([statusResult, scoreResult]) => {
      if (controller.signal.aborted) return;

      if (statusResult.status === "fulfilled") {
        setStatusRows(statusResult.value);
      } else {
        setStatusRows([]);
      }

      if (scoreResult.status === "fulfilled") {
        setScoreRows(scoreResult.value);
      } else {
        setScoreRows([]);
      }

      const firstFailed = [statusResult, scoreResult].find(
        (item) => item.status === "rejected",
      );
      if (firstFailed?.status === "rejected") {
        setStatsError(
          requestMessage(
            firstFailed.reason,
            "Không thể tải đầy đủ số liệu thống kê cho kỳ đánh giá này.",
          ),
        );
      }

      setLoadedStatsKey(`${selectedPeriodId}:${statsRevision}`);
      setStatsBusy(false);
    });

    return () => controller.abort();
  }, [initialized, selectedPeriodId, statsRevision]);

  // 3. Fetch Top 10 Employee Scores from BE when Period or Company filter changes
  useEffect(() => {
    if (!initialized) return;

    if (!selectedPeriodId) {
      hasLoadedTopForPeriodRef.current = "";
      setTopRows([]);
      setTopBusy(false);
      setTopUpdating(false);
      return;
    }

    const controller = new AbortController();
    const isFilteringSamePeriod =
      hasLoadedTopForPeriodRef.current === selectedPeriodId;

    if (isFilteringSamePeriod) {
      setTopUpdating(true);
      setTopBusy(false);
    } else {
      setTopBusy(true);
      setTopUpdating(false);
    }

    statisticsApi
      .getTopEmployeeScores(
        selectedPeriodId,
        selectedCompanyIds,
        controller.signal,
      )
      .then((rows) => {
        if (controller.signal.aborted) return;
        hasLoadedTopForPeriodRef.current = selectedPeriodId;
        setTopRows(rows);
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        if (!isFilteringSamePeriod) setTopRows([]);
        notify(
          "error",
          requestMessage(cause, "Không thể tải bảng xếp hạng Top 10 nhân viên."),
        );
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        setLoadedTopPeriod(selectedPeriodId);
        setTopBusy(false);
        setTopUpdating(false);
      });

    return () => controller.abort();
  }, [initialized, selectedPeriodId, selectedCompanyIds, statsRevision]);

  // Auto-reset Excel export "complete" checkmark states
  useEffect(() => {
    if (exportStatusState !== "complete") return;
    const timer = setTimeout(() => setExportStatusState("idle"), 1400);
    return () => clearTimeout(timer);
  }, [exportStatusState]);

  useEffect(() => {
    if (exportScoreState !== "complete") return;
    const timer = setTimeout(() => setExportScoreState("idle"), 1400);
    return () => clearTimeout(timer);
  }, [exportScoreState]);

  useEffect(() => {
    return () => {
      periodControllerRef.current?.abort();
      exportStatusControllerRef.current?.abort();
      exportScoreControllerRef.current?.abort();
    };
  }, []);

  // Derived options & lookups
  const companyMap = useMemo(() => buildCompanyMap(companies), [companies]);

  const typeOptions = useMemo<SearchableSelectOption[]>(
    () =>
      types.map((item) => ({
        id: String(item.id),
        name: item.name.trim(),
      })),
    [types],
  );

  const periodOptions = useMemo<SearchableSelectOption[]>(
    () =>
      periods.map((item) => ({
        id: String(item.id),
        name: item.name.trim(),
      })),
    [periods],
  );

  const companyOptions = useMemo<SearchableSelectOption[]>(
    () =>
      companies.map((item) => {
        const cleanName = item.companyName.trim();
        const code = (item.shortName || item.companyCode || "").trim();
        const display =
          code &&
          !cleanName
            .toLocaleUpperCase("vi")
            .includes(code.toLocaleUpperCase("vi"))
            ? `${cleanName} (${code})`
            : cleanName;
        return {
          id: String(item.id),
          name: display,
        };
      }),
    [companies],
  );

  // Client-side company filtering for both chart datasets
  const selectedCompanyIdSet = useMemo(
    () =>
      new Set(
        selectedCompanyIds
          .map((id) => Number(id))
          .filter((num) => Number.isFinite(num)),
      ),
    [selectedCompanyIds],
  );

  const filteredStatusRows = useMemo(
    () =>
      selectedCompanyIdSet.size
        ? statusRows.filter((row) => selectedCompanyIdSet.has(row.companyId))
        : statusRows,
    [selectedCompanyIdSet, statusRows],
  );

  const filteredScoreRows = useMemo(
    () =>
      selectedCompanyIdSet.size
        ? scoreRows.filter((row) => selectedCompanyIdSet.has(row.companyId))
        : scoreRows,
    [selectedCompanyIdSet, scoreRows],
  );

  // Shared company color palette & multi-company series across Chart 1 & Chart 2
  const chartCompanySeries = useMemo(
    () =>
      buildChartCompanySeries(
        filteredStatusRows,
        filteredScoreRows,
        companyMap,
        4,
      ),
    [companyMap, filteredScoreRows, filteredStatusRows],
  );

  const statusCompanySeries = useMemo(
    () => projectCompanySeriesForRows(chartCompanySeries, filteredStatusRows),
    [chartCompanySeries, filteredStatusRows],
  );

  const scoreCompanySeries = useMemo(
    () => projectCompanySeriesForRows(chartCompanySeries, filteredScoreRows),
    [chartCompanySeries, filteredScoreRows],
  );

  const companyColorMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const s of chartCompanySeries) {
      if (!s.isAggregate) {
        map.set(s.company.id, s.color);
      }
    }
    return map;
  }, [chartCompanySeries]);

  const scopedCompanies = useMemo(
    () =>
      selectedCompanyIdSet.size
        ? companies.filter((c) => selectedCompanyIdSet.has(c.id))
        : companies,
    [companies, selectedCompanyIdSet],
  );

  const statusChartCategories = useMemo(
    () =>
      buildStatusChartData(
        filteredStatusRows,
        statusCompanySeries,
        companyMap,
      ),
    [companyMap, filteredStatusRows, statusCompanySeries],
  );

  const scoreChartCategories = useMemo(
    () =>
      buildScoreChartData(
        filteredScoreRows,
        scoreCompanySeries,
        companyMap,
      ),
    [companyMap, filteredScoreRows, scoreCompanySeries],
  );

  const companyStatusAggregates = useMemo(
    () => groupCompanyStatusStats(filteredStatusRows, companyMap),
    [companyMap, filteredStatusRows],
  );

  const kpiSummary = useMemo(
    () =>
      computeKpiSummary(
        filteredStatusRows,
        filteredScoreRows,
        companies.length,
        selectedCompanyIds.length,
      ),
    [
      companies.length,
      filteredScoreRows,
      filteredStatusRows,
      selectedCompanyIds.length,
    ],
  );

  // Real data sparkline series for each KPI card
  const sparkTotal = useMemo(
    () => statusChartCategories.map((c) => c.total),
    [statusChartCategories],
  );
  const sparkDone = useMemo(() => {
    const perCompany = companyStatusAggregates.map((c) => c.byTone.done);
    return perCompany.length >= 2
      ? perCompany
      : [0, kpiSummary.completedCount];
  }, [companyStatusAggregates, kpiSummary.completedCount]);
  const sparkRejected = useMemo(() => {
    const perCompany = companyStatusAggregates.map((c) => c.byTone.rejected);
    return perCompany.length >= 2
      ? perCompany
      : [0, kpiSummary.rejectedCount];
  }, [companyStatusAggregates, kpiSummary.rejectedCount]);
  const sparkScore = useMemo(
    () =>
      scoreChartCategories
        .filter((c) => !c.isUnranked)
        .map((c) => c.total),
    [scoreChartCategories],
  );

  const rankedEmployees = useMemo(
    () => rankTopEmployees(topRows, companyMap),
    [companyMap, topRows],
  );

  const selectedType = useMemo(
    () => types.find((item) => String(item.id) === selectedTypeId) ?? null,
    [selectedTypeId, types],
  );

  const selectedPeriod = useMemo(
    () => periods.find((item) => String(item.id) === selectedPeriodId) ?? null,
    [periods, selectedPeriodId],
  );

  const scopeCompanyLabel = useMemo(() => {
    if (!selectedCompanyIds.length) {
      return `Toàn tập đoàn (${companies.length || 0} công ty)`;
    }
    if (selectedCompanyIds.length === 1) {
      const idNum = Number(selectedCompanyIds[0]);
      return companyMap.get(idNum)?.companyName?.trim() || "1 công ty đã chọn";
    }
    return `${selectedCompanyIds.length} công ty đã chọn`;
  }, [companies.length, companyMap, selectedCompanyIds]);

  const shortScopeSummary = useMemo(() => {
    if (!selectedCompanyIds.length) return "tất cả công ty";
    if (selectedCompanyIds.length === 1) return "1 công ty";
    return `${selectedCompanyIds.length} công ty`;
  }, [selectedCompanyIds.length]);

  const heroSubtitle = useMemo(() => {
    const parts: string[] = [];
    if (selectedType?.name) parts.push(selectedType.name.trim());
    if (selectedPeriod?.name) {
      parts.push(selectedPeriod.name.trim());
    } else if (selectedTypeId && !periodsBusy && initialized) {
      parts.push("Chưa có kỳ đánh giá đang mở");
    }
    parts.push(scopeCompanyLabel);
    return parts.join(" · ");
  }, [
    initialized,
    periodsBusy,
    scopeCompanyLabel,
    selectedPeriod,
    selectedType,
    selectedTypeId,
  ]);

  const anyBusy = lookupBusy || periodsBusy || statsBusy || topBusy;
  const noOpenPeriods =
    initialized &&
    !lookupBusy &&
    !periodsBusy &&
    Boolean(selectedTypeId) &&
    periods.length === 0;

  const isDefaultFilterState =
    selectedTypeId === defaultTypeIdRef.current &&
    selectedPeriodId ===
      (defaultPeriodByTypeRef.current.get(defaultTypeIdRef.current) ?? "") &&
    selectedCompanyIds.length === 0;

  // Handlers
  function loadPeriodsForType(typeId: string, overridePeriodId?: string) {
    periodControllerRef.current?.abort();

    const cached = periodCacheRef.current.get(typeId);
    if (cached) {
      const targetPeriodId =
        overridePeriodId ??
        defaultPeriodByTypeRef.current.get(typeId) ??
        pickDefaultPeriodId(cached);
      defaultPeriodByTypeRef.current.set(typeId, pickDefaultPeriodId(cached));
      setPeriods(cached);
      setSelectedPeriodId(targetPeriodId);
      setPeriodsBusy(false);
      return;
    }

    const controller = new AbortController();
    periodControllerRef.current = controller;
    setPeriodsBusy(true);
    setPeriods([]);
    setSelectedPeriodId("");

    statisticsApi
      .getOpenPeriods(typeId, controller.signal)
      .then((loadedPeriods) => {
        if (controller.signal.aborted) return;
        periodCacheRef.current.set(typeId, loadedPeriods);
        const computedDefault = pickDefaultPeriodId(loadedPeriods);
        defaultPeriodByTypeRef.current.set(typeId, computedDefault);
        setPeriods(loadedPeriods);
        setSelectedPeriodId(overridePeriodId ?? computedDefault);
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setPeriods([]);
        setSelectedPeriodId("");
        notify(
          "error",
          requestMessage(
            cause,
            "Không thể tải kỳ đánh giá đang mở cho loại đã chọn.",
          ),
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setPeriodsBusy(false);
        }
      });
  }

  function handleTypeChange(nextTypeId: string) {
    if (!nextTypeId || nextTypeId === selectedTypeId) return;
    setSelectedTypeId(nextTypeId);
    loadPeriodsForType(nextTypeId);
  }

  function handlePeriodChange(nextPeriodId: string) {
    if (!nextPeriodId || nextPeriodId === selectedPeriodId) return;
    setSelectedPeriodId(nextPeriodId);
  }

  function handleRefresh() {
    if (lookupError || !types.length) {
      setLookupRevision((v) => v + 1);
      return;
    }
    periodCacheRef.current.delete(selectedTypeId);
    if (selectedPeriodId) {
      setStatsRevision((v) => v + 1);
    } else if (selectedTypeId) {
      loadPeriodsForType(selectedTypeId);
    }
  }

  function handleResetFilters() {
    const defaultType =
      defaultTypeIdRef.current || types[0]?.id?.toString() || "";
    setSelectedCompanyIds([]);
    if (!defaultType) return;

    const cachedDefaultPeriod =
      defaultPeriodByTypeRef.current.get(defaultType) ?? "";

    if (selectedTypeId === defaultType) {
      if (cachedDefaultPeriod && selectedPeriodId !== cachedDefaultPeriod) {
        setSelectedPeriodId(cachedDefaultPeriod);
      } else if (!periods.length) {
        loadPeriodsForType(defaultType);
      }
      return;
    }

    setSelectedTypeId(defaultType);
    loadPeriodsForType(defaultType, cachedDefaultPeriod || undefined);
  }

  async function handleExportStatus() {
    if (
      statsBusy ||
      !filteredStatusRows.length ||
      exportStatusState === "loading"
    ) {
      return;
    }

    exportStatusControllerRef.current?.abort();
    const controller = new AbortController();
    exportStatusControllerRef.current = controller;
    setExportStatusState("loading");

    try {
      await statisticsApi.exportEvaluationStatus(
        filteredStatusRows,
        `thong-ke-trang-thai-ky-${selectedPeriodId || "kpi"}.xlsx`,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setExportStatusState("complete");
      notify("success", "Đã xuất file Excel tiến độ theo trạng thái.");
    } catch (cause) {
      if (controller.signal.aborted) {
        setExportStatusState("idle");
        return;
      }
      setExportStatusState("idle");
      notify(
        "error",
        requestMessage(cause, "Không thể xuất file Excel tiến độ trạng thái."),
      );
    }
  }

  async function handleExportScore() {
    if (
      statsBusy ||
      !filteredScoreRows.length ||
      exportScoreState === "loading"
    ) {
      return;
    }

    exportScoreControllerRef.current?.abort();
    const controller = new AbortController();
    exportScoreControllerRef.current = controller;
    setExportScoreState("loading");

    try {
      await statisticsApi.exportEvaluationScore(
        filteredScoreRows,
        `thong-ke-xep-loai-ky-${selectedPeriodId || "kpi"}.xlsx`,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setExportScoreState("complete");
      notify("success", "Đã xuất file Excel phân bố xếp loại.");
    } catch (cause) {
      if (controller.signal.aborted) {
        setExportScoreState("idle");
        return;
      }
      setExportScoreState("idle");
      notify(
        "error",
        requestMessage(cause, "Không thể xuất file Excel phân bố xếp loại."),
      );
    }
  }

  return (
    <div className="hr-stats__page">
      {/* 1. Hero Header */}
      <header className="hr-stats__hero">
        <div className="hr-stats__heroCopy">
          <h1>Thống kê &amp; Xếp hạng KPI</h1>
          <p title={heroSubtitle}>
            {heroSubtitle || "Đang tải dữ liệu thống kê…"}
          </p>
        </div>

        <div className="hr-stats__heroActions">
          <button
            type="button"
            className="hr-stats__btn"
            disabled={anyBusy}
            onClick={handleRefresh}
          >
            <ReloadIcon
              className={anyBusy ? "hr-stats__spinning" : undefined}
              aria-hidden="true"
            />
            <span>Làm mới</span>
          </button>
        </div>
      </header>

      {/* 2. Filter Bar */}
      <section className="hr-stats__filters" aria-label="Bộ lọc thống kê KPI">
        <div className="hr-stats__filterGrid">
          <div className="hr-stats__field" title={selectedType?.name}>
            <label htmlFor="stats-evaluation-type">Loại đánh giá</label>
            <SearchableSelect
              id="stats-evaluation-type"
              label="Loại đánh giá"
              placeholder="Chọn loại đánh giá"
              options={typeOptions}
              value={selectedTypeId}
              loading={lookupBusy}
              disabled={lookupBusy}
              required
              onChange={handleTypeChange}
            />
          </div>

          <div className="hr-stats__field" title={selectedPeriod?.name}>
            <label htmlFor="stats-period">Kỳ đánh giá (đang mở)</label>
            <SearchableSelect
              id="stats-period"
              label="Kỳ đánh giá"
              placeholder={
                periodsBusy
                  ? "Đang tải kỳ đánh giá…"
                  : noOpenPeriods
                    ? "Không có kỳ mở"
                    : "Chọn kỳ đánh giá"
              }
              options={periodOptions}
              value={selectedPeriodId}
              loading={periodsBusy}
              disabled={lookupBusy || periodsBusy || !periods.length}
              emptyMessage="Không có kỳ đánh giá đang mở"
              onChange={handlePeriodChange}
            />
          </div>

          <div className="hr-stats__field">
            <label htmlFor="stats-companies">Công ty / Đơn vị</label>
            <SearchableSelect
              id="stats-companies"
              label="Công ty"
              placeholder="Tất cả công ty"
              options={companyOptions}
              multiple
              value={selectedCompanyIds}
              loading={lookupBusy}
              disabled={lookupBusy}
              onChange={setSelectedCompanyIds}
            />
          </div>

          <div className="hr-stats__filterActionCell">
            <button
              type="button"
              className="hr-stats__btn hr-stats__resetBtn"
              disabled={lookupBusy || periodsBusy || isDefaultFilterState}
              onClick={handleResetFilters}
            >
              <ResetIcon aria-hidden="true" />
              <span>Đặt lại</span>
            </button>
          </div>
        </div>

        {(lookupError || statsError || noOpenPeriods) && (
          <div
            className="hr-stats__banner"
            data-tone={
              noOpenPeriods && !lookupError && !statsError ? "info" : "warning"
            }
            role="status"
          >
            <ExclamationTriangleIcon aria-hidden="true" />
            <span>
              {lookupError ||
                statsError ||
                `Loại đánh giá "${selectedType?.name?.trim() ?? ""}" hiện chưa có kỳ đánh giá nào đang mở (StatusPeriod = Open).`}
            </span>
          </div>
        )}
      </section>

      {/* 3. Upgraded 4 KPI Summary Cards */}
      {(() => {
        const statsAwaitingFetch = Boolean(
          selectedPeriodId && loadedStatsKey !== `${selectedPeriodId}:${statsRevision}`,
        );
        const topAwaitingFetch = Boolean(
          selectedPeriodId && loadedTopPeriod !== selectedPeriodId,
        );
        const kpiBusy = lookupBusy || periodsBusy || statsBusy || statsAwaitingFetch;
        const childResetKey = `${selectedPeriodId}:${selectedCompanyIds.join(",")}`;
        return (
          <>
            <section
              className="hr-stats__kpiGrid"
              aria-label="Chỉ số tổng hợp kỳ đánh giá"
            >
              <article className="hr-stats__kpiCard" data-accent="brand">
                <div className="hr-stats__kpiIcon" data-accent="brand" aria-hidden="true">
                  <LayersIcon />
                </div>
                <div className="hr-stats__kpiMain">
                  <span className="hr-stats__kpiLabel">Tổng phiếu đánh giá</span>
                  {kpiBusy ? (
                    <span className="hr-stats__skeleton hr-stats__skeletonKpi" />
                  ) : (
                    <strong className="hr-stats__kpiValue">
                      {kpiSummary.totalReviews.toLocaleString("vi-VN")}
                    </strong>
                  )}
                  <span className="hr-stats__kpiSub">
                    {kpiBusy
                      ? "Đang đồng bộ…"
                      : `${kpiSummary.activeCompanyCount}/${kpiSummary.scopeCompanyCount || kpiSummary.activeCompanyCount} đơn vị`}
                  </span>
                </div>
                <div className="hr-stats__kpiVisual">
                  <span className="hr-stats__kpiPill" data-accent="brand">
                    {kpiBusy ? "—" : `${kpiSummary.activeCompanyCount} c.ty`}
                  </span>
                  <KpiSparkline points={sparkTotal} accent="brand" />
                </div>
              </article>

              <article className="hr-stats__kpiCard" data-accent="emerald">
                <div
                  className="hr-stats__kpiIcon"
                  data-accent="emerald"
                  aria-hidden="true"
                >
                  <CheckCircledIcon />
                </div>
                <div className="hr-stats__kpiMain">
                  <span className="hr-stats__kpiLabel">Đã hoàn tất / Đã duyệt</span>
                  {kpiBusy ? (
                    <span className="hr-stats__skeleton hr-stats__skeletonKpi" />
                  ) : (
                    <strong className="hr-stats__kpiValue">
                      {formatPercent(kpiSummary.completedPct)}
                    </strong>
                  )}
                  <span className="hr-stats__kpiSub">
                    {kpiBusy
                      ? "Đang đồng bộ…"
                      : `${kpiSummary.completedCount.toLocaleString("vi-VN")} / ${kpiSummary.statusTotal.toLocaleString("vi-VN")} phiếu`}
                  </span>
                </div>
                <div className="hr-stats__kpiVisual">
                  <span className="hr-stats__kpiPill" data-accent="emerald">
                    {kpiBusy ? "—" : `${kpiSummary.completedCount.toLocaleString("vi-VN")} phiếu`}
                  </span>
                  <KpiSparkline points={sparkDone} accent="emerald" />
                </div>
              </article>

              <article className="hr-stats__kpiCard" data-accent="rose">
                <div className="hr-stats__kpiIcon" data-accent="rose" aria-hidden="true">
                  <CrossCircledIcon />
                </div>
                <div className="hr-stats__kpiMain">
                  <span className="hr-stats__kpiLabel">Bị từ chối</span>
                  {kpiBusy ? (
                    <span className="hr-stats__skeleton hr-stats__skeletonKpi" />
                  ) : (
                    <strong className="hr-stats__kpiValue">
                      {kpiSummary.rejectedCount.toLocaleString("vi-VN")}
                    </strong>
                  )}
                  <span className="hr-stats__kpiSub">
                    {kpiBusy
                      ? "Đang đồng bộ…"
                      : kpiSummary.rejectedCount > 0
                        ? "Cần rà soát & xử lý lại"
                        : "Không có phiếu từ chối"}
                  </span>
                </div>
                <div className="hr-stats__kpiVisual">
                  <span className="hr-stats__kpiPill" data-accent="rose">
                    {kpiBusy ? "—" : formatPercent(kpiSummary.rejectedPct)}
                  </span>
                  <KpiSparkline points={sparkRejected} accent="rose" />
                </div>
              </article>

              <article className="hr-stats__kpiCard" data-accent="cobalt">
                <div
                  className="hr-stats__kpiIcon"
                  data-accent="cobalt"
                  aria-hidden="true"
                >
                  <BarChartIcon />
                </div>
                <div className="hr-stats__kpiMain">
                  <span className="hr-stats__kpiLabel">Đạt mức 1.0 (Xuất sắc)</span>
                  {kpiBusy ? (
                    <span className="hr-stats__skeleton hr-stats__skeletonKpi" />
                  ) : (
                    <strong className="hr-stats__kpiValue">
                      {formatPercent(kpiSummary.rank10Pct)}
                    </strong>
                  )}
                  <span className="hr-stats__kpiSub">
                    {kpiBusy
                      ? "Đang đồng bộ…"
                      : `Chưa chấm: ${kpiSummary.unrankedCount.toLocaleString("vi-VN")} phiếu`}
                  </span>
                </div>
                <div className="hr-stats__kpiVisual">
                  <span className="hr-stats__kpiPill" data-accent="cobalt">
                    {kpiBusy
                      ? "—"
                      : `${kpiSummary.rank10Count.toLocaleString("vi-VN")}/${kpiSummary.rankedTotal.toLocaleString("vi-VN")}`}
                  </span>
                  <KpiSparkline points={sparkScore} accent="cobalt" />
                </div>
              </article>
            </section>

            {/* 4. Charts (Container Query: 2 cols at >= 1080px, 1 col when narrower / sidebar expanded) */}
            <div className="hr-stats__chartsWrap">
              <div className="hr-stats__chartsGrid">
                <StatusProgressCard
                  categories={statusChartCategories}
                  companySeries={statusCompanySeries}
                  rawRows={filteredStatusRows}
                  scopedCompanies={scopedCompanies}
                  companyMap={companyMap}
                  companyColorMap={companyColorMap}
                  totalCount={kpiSummary.statusTotal}
                  scopeSummary={shortScopeSummary}
                  resetKey={childResetKey}
                  loading={kpiBusy}
                  exportState={exportStatusState}
                  onExport={handleExportStatus}
                />

                <ScoreRankCard
                  categories={scoreChartCategories}
                  companySeries={scoreCompanySeries}
                  rawRows={filteredScoreRows}
                  scopedCompanies={scopedCompanies}
                  companyMap={companyMap}
                  companyColorMap={companyColorMap}
                  overallTotal={kpiSummary.scoreTotal}
                  rankedTotal={kpiSummary.rankedTotal}
                  scopeSummary={shortScopeSummary}
                  resetKey={childResetKey}
                  loading={kpiBusy}
                  exportState={exportScoreState}
                  onExport={handleExportScore}
                />
              </div>
            </div>

            {/* 5. Top 10 Employee Leaderboard */}
            <TopEmployeeLeaderboard
              employees={rankedEmployees}
              companyColorMap={companyColorMap}
              resetKey={childResetKey}
              loading={lookupBusy || periodsBusy || topBusy || topAwaitingFetch}
              updating={topUpdating}
              selectedCompanyCount={selectedCompanyIds.length}
            />
          </>
        );
      })()}
    </div>
  );
}
