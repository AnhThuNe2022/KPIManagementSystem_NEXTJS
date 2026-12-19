"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAppToast, type SelectOption } from "@/components/ds";
import { getErrorMessage, isAbortError } from "@/lib/http/request";
import { statisticsApi } from "../services/statisticsApi";
import type {
  ScoreRankStatRow,
  StatisticalCompanyDto,
  StatisticalEvaluationTypeDto,
  StatisticalPeriodDto,
  StatusStatRow,
  TopEmployeeStatRow,
} from "../types";
import {
  computeKpiSummary,
  groupCompanyStatusStats,
  rankTopEmployees,
} from "../utils/analytics";
import {
  buildChartCompanySeries,
  buildScoreChartData,
  buildStatusChartData,
  projectCompanySeriesForRows,
} from "../utils/chartTransforms";
import {
  buildCompanyMap,
  deriveCompaniesFromStatsRows,
  pickDefaultPeriodId,
  pickDefaultTypeId,
} from "../utils/companyMeta";
import { useExcelExport } from "./useExcelExport";

export function useStatisticalData() {
  const showToast = useAppToast();

  // Lookups
  const [types, setTypes] = useState<StatisticalEvaluationTypeDto[]>([]);
  const [periods, setPeriods] = useState<StatisticalPeriodDto[]>([]);
  const [companies, setCompanies] = useState<StatisticalCompanyDto[]>([]);

  // Selections
  const [selectedTypeId, setSelectedTypeId] = useState("");
  const [selectedPeriodId, setSelectedPeriodId] = useState("");
  const [selectedCompanyIds, setSelectedCompanyIds] = useState<string[]>([]);

  // Status & errors
  const [initialized, setInitialized] = useState(false);
  const [lookupBusy, setLookupBusy] = useState(true);
  const [periodsBusy, setPeriodsBusy] = useState(false);
  const [statsBusy, setStatsBusy] = useState(false);
  const [topBusy, setTopBusy] = useState(false);
  const [topUpdating, setTopUpdating] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [statsError, setStatsError] = useState("");

  // Datasets
  const [statusRows, setStatusRows] = useState<StatusStatRow[]>([]);
  const [scoreRows, setScoreRows] = useState<ScoreRankStatRow[]>([]);
  const [topRows, setTopRows] = useState<TopEmployeeStatRow[]>([]);

  // Exports
  const statusExport = useExcelExport();
  const scoreExport = useExcelExport();
  const resetStatusExport = statusExport.reset;
  const resetScoreExport = scoreExport.reset;
  const runStatusExport = statusExport.run;
  const runScoreExport = scoreExport.run;

  // Anti-flash & revision keys
  const [lookupRevision, setLookupRevision] = useState(0);
  const [statsRevision, setStatsRevision] = useState(0);
  const [loadedStatsKey, setLoadedStatsKey] = useState("");
  const [loadedTopKey, setLoadedTopKey] = useState("");

  const periodCacheRef = useRef<Map<string, StatisticalPeriodDto[]>>(new Map());
  const [defaultTypeId, setDefaultTypeId] = useState("");
  const [defaultPeriodByType, setDefaultPeriodByType] = useState<Record<string, string>>({});
  const hasLoadedTopKeyRef = useRef("");
  const periodControllerRef = useRef<AbortController | null>(null);

  const companyIdsKey = useMemo(() => selectedCompanyIds.join(","), [selectedCompanyIds]);
  const statsKey = selectedPeriodId ? `${selectedPeriodId}:${statsRevision}` : "";

  // Effect 1 — Initial lookups (Types, Companies, Default Open Periods)
  useEffect(() => {
    const controller = new AbortController();
    periodControllerRef.current?.abort();
    periodCacheRef.current.clear();
    setDefaultPeriodByType({});
    setLookupBusy(true);
    setLookupError("");

    Promise.allSettled([
      statisticsApi.getEvaluationTypes(controller.signal),
      statisticsApi.getCompanies(controller.signal),
    ]).then(async ([typeResult, companyResult]) => {
      if (controller.signal.aborted) return;

      const parsedTypes = typeResult.status === "fulfilled" ? typeResult.value : [];
      const parsedCompanies = companyResult.status === "fulfilled" ? companyResult.value : [];
      setTypes(parsedTypes);
      setCompanies(parsedCompanies);

      const failed = [typeResult, companyResult].find(
        (res) => res.status === "rejected" && !isAbortError(res.reason),
      );
      if (failed?.status === "rejected") {
        setLookupError(
          getErrorMessage(failed.reason, "Chưa tải đủ dữ liệu bộ lọc. Vui lòng thử làm mới."),
        );
      }

      const nextDefaultTypeId = pickDefaultTypeId(parsedTypes);
      setDefaultTypeId(nextDefaultTypeId);

      if (!nextDefaultTypeId) {
        setSelectedTypeId("");
        setPeriods([]);
        setSelectedPeriodId("");
        setInitialized(true);
        setLookupBusy(false);
        return;
      }

      try {
        const openPeriods = await statisticsApi.getOpenPeriods(nextDefaultTypeId, controller.signal);
        if (controller.signal.aborted) return;
        periodCacheRef.current.set(nextDefaultTypeId, openPeriods);
        const nextDefaultPeriodId = pickDefaultPeriodId(openPeriods);
        setDefaultPeriodByType((prev) => ({ ...prev, [nextDefaultTypeId]: nextDefaultPeriodId }));
        setSelectedTypeId(nextDefaultTypeId);
        setPeriods(openPeriods);
        setSelectedPeriodId(nextDefaultPeriodId);
      } catch (cause: unknown) {
        if (!controller.signal.aborted && !isAbortError(cause)) {
          setSelectedTypeId(nextDefaultTypeId);
          setPeriods([]);
          setSelectedPeriodId("");
          setLookupError(
            getErrorMessage(cause, "Không thể tải danh sách kỳ đánh giá đang mở."),
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setInitialized(true);
          setLookupBusy(false);
        }
      }
    });

    return () => controller.abort();
  }, [lookupRevision]);

  // Effect 2 — Fetch status & score-rank stats once per period (client-side company filtering)
  useEffect(() => {
    if (!initialized) return;

    resetStatusExport();
    resetScoreExport();

    if (!selectedPeriodId) {
      setStatusRows([]);
      setScoreRows([]);
      setStatsError("");
      setStatsBusy(false);
      setLoadedStatsKey("");
      return;
    }

    const controller = new AbortController();
    const requestKey = `${selectedPeriodId}:${statsRevision}`;
    setStatsBusy(true);
    setStatsError("");

    Promise.allSettled([
      statisticsApi.getReviewByStatus(selectedPeriodId, controller.signal),
      statisticsApi.getReviewByScoreRank(selectedPeriodId, controller.signal),
    ]).then(([statusRes, scoreRes]) => {
      if (controller.signal.aborted) return;

      setStatusRows(statusRes.status === "fulfilled" ? statusRes.value : []);
      setScoreRows(scoreRes.status === "fulfilled" ? scoreRes.value : []);

      const firstFailed = [statusRes, scoreRes].find(
        (res) => res.status === "rejected" && !isAbortError(res.reason),
      );
      if (firstFailed?.status === "rejected") {
        setStatsError(
          getErrorMessage(firstFailed.reason, "Chưa tải đầy đủ dữ liệu thống kê KPI."),
        );
      }

      setLoadedStatsKey(requestKey);
      setStatsBusy(false);
    });

    return () => controller.abort();
  }, [initialized, selectedPeriodId, statsRevision, resetStatusExport, resetScoreExport]);

  // Effect 3 — Fetch Top 10 Employee Scores (server-side company filtering)
  useEffect(() => {
    if (!initialized) return;

    if (!selectedPeriodId) {
      hasLoadedTopKeyRef.current = "";
      setTopRows([]);
      setTopBusy(false);
      setTopUpdating(false);
      setLoadedTopKey("");
      return;
    }

    const controller = new AbortController();
    const requestKey = `${selectedPeriodId}:${statsRevision}`;
    const isFilteringSamePeriod = hasLoadedTopKeyRef.current === requestKey;
    if (isFilteringSamePeriod) {
      setTopUpdating(true);
      setTopBusy(false);
    } else {
      setTopBusy(true);
      setTopUpdating(false);
    }

    const ids = companyIdsKey ? companyIdsKey.split(",") : [];

    statisticsApi
      .getTopEmployeeScores(selectedPeriodId, ids, controller.signal)
      .then((rows) => {
        if (controller.signal.aborted) return;
        hasLoadedTopKeyRef.current = requestKey;
        setTopRows(rows);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted || isAbortError(cause)) return;
        if (!isFilteringSamePeriod) setTopRows([]);
        showToast(
          "error",
          getErrorMessage(cause, "Chưa tải được bảng xếp hạng Top 10 nhân viên."),
          "hr-stats-top-err",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadedTopKey(requestKey);
          setTopBusy(false);
          setTopUpdating(false);
        }
      });

    return () => controller.abort();
  }, [initialized, selectedPeriodId, companyIdsKey, statsRevision, showToast]);

  useEffect(
    () => () => {
      periodControllerRef.current?.abort();
    },
    [],
  );

  // Period loader for type switch
  const loadPeriodsForType = useCallback(
    (typeId: string, overridePeriodId?: string) => {
      periodControllerRef.current?.abort();
      const cached = periodCacheRef.current.get(typeId);
      if (cached) {
        setPeriods(cached);
        const nextPeriod =
          overridePeriodId ??
          defaultPeriodByType[typeId] ??
          pickDefaultPeriodId(cached);
        setDefaultPeriodByType((prev) =>
          prev[typeId] === nextPeriod ? prev : { ...prev, [typeId]: nextPeriod },
        );
        setSelectedPeriodId(nextPeriod);
        setPeriodsBusy(false);
        return;
      }

      const controller = new AbortController();
      periodControllerRef.current = controller;
      setPeriodsBusy(true);

      statisticsApi
        .getOpenPeriods(typeId, controller.signal)
        .then((openPeriods) => {
          if (controller.signal.aborted) return;
          periodCacheRef.current.set(typeId, openPeriods);
          const nextPeriod = overridePeriodId ?? pickDefaultPeriodId(openPeriods);
          setDefaultPeriodByType((prev) => ({ ...prev, [typeId]: nextPeriod }));
          setPeriods(openPeriods);
          setSelectedPeriodId(nextPeriod);
        })
        .catch((cause: unknown) => {
          if (controller.signal.aborted || isAbortError(cause)) return;
          setPeriods([]);
          setSelectedPeriodId("");
          showToast(
            "error",
            getErrorMessage(cause, "Không thể tải danh sách kỳ đánh giá đang mở."),
            "hr-stats-period-err",
          );
        })
        .finally(() => {
          if (!controller.signal.aborted) setPeriodsBusy(false);
        });
    },
    [defaultPeriodByType, showToast],
  );

  // Derived lookups & filtered slices
  const companyMap = useMemo(() => buildCompanyMap(companies), [companies]);
  const selectedCompanyIdSet = useMemo(
    () => new Set(selectedCompanyIds.map((id) => Number(id)).filter(Number.isFinite)),
    [selectedCompanyIds],
  );

  const scopedCompanies = useMemo(() => {
    if (selectedCompanyIdSet.size === 0) return companies;
    return companies.filter((c) => selectedCompanyIdSet.has(c.id));
  }, [companies, selectedCompanyIdSet]);

  const filteredStatusRows = useMemo(() => {
    if (selectedCompanyIdSet.size === 0) return statusRows;
    return statusRows.filter((row) => selectedCompanyIdSet.has(row.companyId));
  }, [selectedCompanyIdSet, statusRows]);

  const filteredScoreRows = useMemo(() => {
    if (selectedCompanyIdSet.size === 0) return scoreRows;
    return scoreRows.filter((row) => selectedCompanyIdSet.has(row.companyId));
  }, [scoreRows, selectedCompanyIdSet]);

  const sharedCompanySeries = useMemo(
    () => buildChartCompanySeries(filteredStatusRows, filteredScoreRows, companyMap, 4),
    [companyMap, filteredScoreRows, filteredStatusRows],
  );

  const statusSeries = useMemo(
    () => projectCompanySeriesForRows(sharedCompanySeries, filteredStatusRows),
    [filteredStatusRows, sharedCompanySeries],
  );

  const scoreSeries = useMemo(
    () => projectCompanySeriesForRows(sharedCompanySeries, filteredScoreRows),
    [filteredScoreRows, sharedCompanySeries],
  );

  const companyColorMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const s of sharedCompanySeries) {
      if (!s.isAggregate) map.set(s.company.id, s.color);
    }
    return map;
  }, [sharedCompanySeries]);

  const statusChartCategories = useMemo(
    () => buildStatusChartData(filteredStatusRows, statusSeries),
    [filteredStatusRows, statusSeries],
  );

  const scoreChartCategories = useMemo(
    () => buildScoreChartData(filteredScoreRows, scoreSeries),
    [filteredScoreRows, scoreSeries],
  );

  const companyStatusAggs = useMemo(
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
    [companies.length, filteredScoreRows, filteredStatusRows, selectedCompanyIds.length],
  );

  const rankedTopEmployees = useMemo(
    () => rankTopEmployees(topRows, companyMap),
    [companyMap, topRows],
  );

  // Sparkline series
  const totalSpark = useMemo(
    () => statusChartCategories.map((c) => c.total),
    [statusChartCategories],
  );
  const doneSpark = useMemo(() => {
    const pts = companyStatusAggs.map((c) => c.byTone.done);
    return pts.length >= 2 ? pts : [0, kpiSummary.completedCount];
  }, [companyStatusAggs, kpiSummary.completedCount]);
  const rejectedSpark = useMemo(() => {
    const pts = companyStatusAggs.map((c) => c.byTone.rejected);
    return pts.length >= 2 ? pts : [0, kpiSummary.rejectedCount];
  }, [companyStatusAggs, kpiSummary.rejectedCount]);
  const scoreSpark = useMemo(
    () => scoreChartCategories.filter((c) => !c.isUnranked).map((c) => c.total),
    [scoreChartCategories],
  );

  // Dropdown options
  const typeOptions: SelectOption[] = useMemo(
    () => types.map((t) => ({ value: String(t.id), label: t.name })),
    [types],
  );
  const periodOptions: SelectOption[] = useMemo(
    () => periods.map((p) => ({ value: String(p.id), label: p.name })),
    [periods],
  );
  // Companies that actually have data in the currently selected period (matches legacy filter)
  const availableCompanies = useMemo<StatisticalCompanyDto[]>(
    () => deriveCompaniesFromStatsRows(statusRows, scoreRows, companyMap),
    [companyMap, scoreRows, statusRows],
  );

  const companyOptions: SelectOption[] = useMemo(
    () =>
      availableCompanies.map((c) => {
        const code = (c.shortName || c.companyCode || "").trim();
        const label =
          code && !c.companyName.toUpperCase().includes(code.toUpperCase())
            ? `${c.companyName} (${code})`
            : c.companyName;
        return { value: String(c.id), label };
      }),
    [availableCompanies],
  );

  const selectedType = useMemo(
    () => types.find((t) => String(t.id) === selectedTypeId) ?? null,
    [selectedTypeId, types],
  );
  const selectedPeriod = useMemo(
    () => periods.find((p) => String(p.id) === selectedPeriodId) ?? null,
    [periods, selectedPeriodId],
  );

  const scopeCompanyLabel =
    selectedCompanyIds.length === 0
      ? "Tất cả công ty"
      : selectedCompanyIds.length === 1
        ? companyMap.get(Number(selectedCompanyIds[0]))?.companyName ?? "1 công ty"
        : `${selectedCompanyIds.length} công ty đã chọn`;

  const subtitle = `${selectedType?.name ?? "Đang tải loại đánh giá"} · ${
    selectedPeriod?.name ??
    (periods.length === 0 && initialized ? "Chưa có kỳ đánh giá đang mở" : "…")
  } · ${scopeCompanyLabel}`;

  const statsAwaitingFetch = Boolean(statsKey && loadedStatsKey !== statsKey);
  const topAwaitingFetch = Boolean(statsKey && loadedTopKey !== statsKey);
  const kpiBusy = lookupBusy || periodsBusy || statsBusy || statsAwaitingFetch;
  const leaderboardLoading = lookupBusy || periodsBusy || topBusy || topAwaitingFetch;
  const anyBusy = kpiBusy || leaderboardLoading || topUpdating;

  const noOpenPeriods =
    initialized &&
    !lookupBusy &&
    !periodsBusy &&
    Boolean(selectedTypeId) &&
    periods.length === 0;

  const defaultPeriod = defaultPeriodByType[defaultTypeId] ?? "";
  const isDefaultFilterState =
    selectedTypeId === defaultTypeId &&
    selectedPeriodId === defaultPeriod &&
    selectedCompanyIds.length === 0;

  const childResetKey = `${selectedPeriodId}:${companyIdsKey}`;

  // Handlers
  const handleTypeChange = useCallback(
    (nextTypeId: string) => {
      if (!nextTypeId || nextTypeId === selectedTypeId) return;
      setSelectedCompanyIds((prev) => (prev.length === 0 ? prev : []));
      setSelectedTypeId(nextTypeId);
      loadPeriodsForType(nextTypeId);
    },
    [loadPeriodsForType, selectedTypeId],
  );

  const handlePeriodChange = useCallback(
    (nextPeriodId: string) => {
      if (!nextPeriodId || nextPeriodId === selectedPeriodId) return;
      setSelectedCompanyIds((prev) => (prev.length === 0 ? prev : []));
      setSelectedPeriodId(nextPeriodId);
    },
    [selectedPeriodId],
  );

  const handleRefresh = useCallback(() => {
    if (lookupError || types.length === 0) {
      setLookupRevision((v) => v + 1);
      return;
    }
    if (selectedTypeId) {
      periodCacheRef.current.delete(selectedTypeId);
      loadPeriodsForType(selectedTypeId, selectedPeriodId || undefined);
    }
    if (selectedPeriodId) {
      setStatsRevision((v) => v + 1);
    }
  }, [loadPeriodsForType, lookupError, selectedPeriodId, selectedTypeId, types.length]);

  const handleResetFilters = useCallback(() => {
    setSelectedCompanyIds((prev) => (prev.length === 0 ? prev : []));
    if (!defaultTypeId) return;
    setSelectedTypeId(defaultTypeId);
    loadPeriodsForType(defaultTypeId, defaultPeriodByType[defaultTypeId]);
  }, [defaultPeriodByType, defaultTypeId, loadPeriodsForType]);

  const handleExportStatus = useCallback(() => {
    if (kpiBusy || filteredStatusRows.length === 0 || statusExport.state === "loading") return;
    void runStatusExport(
      (signal) =>
        statisticsApi.exportEvaluationStatus(
          filteredStatusRows,
          `thong-ke-trang-thai-ky-${selectedPeriodId || "kpi"}.xlsx`,
          signal,
        ),
      {
        onSuccess: () => {
          showToast(
            "success",
            "Đã xuất file Excel thống kê trạng thái.",
            "hr-stats-export-status-ok",
          );
        },
        onError: (cause) => {
          showToast(
            "error",
            getErrorMessage(cause, "Chưa xuất được file thống kê trạng thái."),
            "hr-stats-export-status-err",
          );
        },
      },
    );
  }, [filteredStatusRows, kpiBusy, runStatusExport, selectedPeriodId, showToast, statusExport.state]);

  const handleExportScore = useCallback(() => {
    if (kpiBusy || filteredScoreRows.length === 0 || scoreExport.state === "loading") return;
    void runScoreExport(
      (signal) =>
        statisticsApi.exportEvaluationScore(
          filteredScoreRows,
          `thong-ke-xep-loai-ky-${selectedPeriodId || "kpi"}.xlsx`,
          signal,
        ),
      {
        onSuccess: () => {
          showToast(
            "success",
            "Đã xuất file Excel thống kê xếp loại.",
            "hr-stats-export-score-ok",
          );
        },
        onError: (cause) => {
          showToast(
            "error",
            getErrorMessage(cause, "Chưa xuất được file thống kê xếp loại."),
            "hr-stats-export-score-err",
          );
        },
      },
    );
  }, [filteredScoreRows, kpiBusy, runScoreExport, scoreExport.state, selectedPeriodId, showToast]);

  return {
    // Options & selected values
    typeOptions,
    periodOptions,
    companyOptions,
    selectedTypeId,
    selectedPeriodId,
    selectedCompanyIds,
    selectedType,
    subtitle,
    scopeCompanyLabel,

    // Busy & error states
    lookupBusy,
    periodsBusy,
    kpiBusy,
    leaderboardLoading,
    topUpdating,
    anyBusy,
    lookupError,
    statsError,
    noOpenPeriods,
    isDefaultFilterState,
    childResetKey,

    // Computed datasets
    companyMap,
    scopedCompanies,
    filteredStatusRows,
    filteredScoreRows,
    statusSeries,
    scoreSeries,
    companyColorMap,
    statusChartCategories,
    scoreChartCategories,
    kpiSummary,
    rankedTopEmployees,
    totalSpark,
    doneSpark,
    rejectedSpark,
    scoreSpark,

    // Exports & handlers
    exportStatusState: statusExport.state,
    exportScoreState: scoreExport.state,
    onTypeChange: handleTypeChange,
    onPeriodChange: handlePeriodChange,
    onCompanyIdsChange: setSelectedCompanyIds,
    onRefresh: handleRefresh,
    onResetFilters: handleResetFilters,
    onExportStatus: handleExportStatus,
    onExportScore: handleExportScore,
  };
}
