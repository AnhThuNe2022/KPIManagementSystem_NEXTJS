"use client";

import React, { useCallback, useMemo } from "react";
import { Award, Percent } from "lucide-react";
import type { ExcelExportState } from "../hooks/useExcelExport";
import type {
  ChartCompanySeries,
  ScoreChartCategory,
  ScoreRankStatRow,
  StatisticalCompanyDto,
} from "../types";
import { buildFullScoreCompanyDetails } from "../utils/analytics";
import { formatPercent, formatStatNumber } from "../utils/formatters";
import {
  StatisticalChartCard,
  type StatisticalChartDatum,
  type StatisticalChartTooltipMeta,
} from "./StatisticalChartCard";

interface ScoreRankCardProps {
  loading: boolean;
  scopeSummary: string;
  overallTotal: number;
  rankedTotal: number;
  categories: ScoreChartCategory[];
  companySeries: ChartCompanySeries[];
  rawRows: ScoreRankStatRow[];
  scopedCompanies: StatisticalCompanyDto[];
  companyMap: Map<number, StatisticalCompanyDto>;
  companyColorMap: Map<number, string>;
  resetKey: string;
  exportState: ExcelExportState;
  onExport: () => void;
}

const SKELETON_HEIGHTS = [35, 58, 74, 92, 46];

export function ScoreRankCard({
  loading,
  scopeSummary,
  overallTotal,
  rankedTotal,
  categories,
  companySeries,
  rawRows,
  scopedCompanies,
  companyMap,
  companyColorMap,
  resetKey,
  exportState,
  onExport,
}: ScoreRankCardProps) {
  const hasData = overallTotal > 0;

  const chartCategories = useMemo<StatisticalChartDatum[]>(
    () =>
      categories.map((cat) => ({
        key: cat.key,
        label: cat.label,
        axisLines: [cat.label],
        subLabel: cat.subLabel,
        total: cat.total,
        values: cat.values,
        isUnranked: cat.isUnranked,
      })),
    [categories],
  );

  const detailCategories = useMemo(
    () =>
      categories.map((c) => ({
        key: c.key,
        label: c.isUnranked ? "Chưa chấm" : `Mức ${c.label}`,
        count: c.total,
      })),
    [categories],
  );

  const buildDetailRows = useCallback(
    (categoryKey: string | null) =>
      buildFullScoreCompanyDetails(
        rawRows,
        scopedCompanies,
        companyMap,
        categoryKey,
        companyColorMap,
      ),
    [companyColorMap, companyMap, rawRows, scopedCompanies],
  );

  const formatHitAriaLabel = useCallback(
    (cat: StatisticalChartDatum) =>
      `${cat.isUnranked ? "Chưa chấm" : `Mức ${cat.label} (${cat.subLabel ?? ""})`}: ${formatStatNumber(cat.total)} phiếu. Bấm để xem chi tiết từng công ty.`,
    [],
  );

  const getTooltipMeta = useCallback(
    (
      cat: StatisticalChartDatum,
      isolatedSeries: ChartCompanySeries | null,
    ): StatisticalChartTooltipMeta => {
      let overall = overallTotal;
      let ranked = rankedTotal;
      if (isolatedSeries) {
        overall = 0;
        ranked = 0;
        for (const item of categories) {
          const val = item.values[isolatedSeries.key] ?? 0;
          overall += val;
          if (!item.isUnranked) ranked += val;
        }
      }
      const count = isolatedSeries ? (cat.values[isolatedSeries.key] ?? 0) : cat.total;
      const overallPct = overall > 0 ? (count / overall) * 100 : 0;
      const rankedPct = !cat.isUnranked && ranked > 0 ? (count / ranked) * 100 : null;

      return {
        title: cat.isUnranked ? "Chưa có điểm" : `Mức ${cat.label} — ${cat.subLabel ?? ""}`,
        valueLabel: isolatedSeries ? `Riêng ${isolatedSeries.company.code}:` : "Số phiếu:",
        summaryText: `${formatStatNumber(count)} (${formatPercent(overallPct)} tổng${
          rankedPct != null ? ` · ${formatPercent(rankedPct)} đã chấm` : ""
        })`,
      };
    },
    [categories, overallTotal, rankedTotal],
  );

  return (
    <StatisticalChartCard
      loading={loading}
      accent="purple"
      title="Phân bố xếp loại theo Total Score"
      headerIcon={<Award className="h-4 w-4" aria-hidden="true" />}
      subtitle={
        loading
          ? "Đang tải phân bố xếp loại…"
          : hasData
            ? `Tổng số bản đánh giá (${scopeSummary}): ${formatStatNumber(overallTotal)} · Đã chấm: ${formatStatNumber(rankedTotal)}`
            : "Chưa có dữ liệu xếp loại cho bộ lọc hiện tại"
      }
      emptyText="Chưa có dữ liệu xếp loại điểm cho phạm vi đã chọn."
      svgAriaLabel="Biểu đồ phân bố xếp loại theo Total Score"
      modeAriaLabel="Chế độ biểu đồ xếp loại"
      secondaryMode="percent"
      secondaryModeLabel="Tỷ lệ %"
      secondaryModeIcon={<Percent className="h-3.5 w-3.5" aria-hidden="true" />}
      categories={chartCategories}
      companySeries={companySeries}
      totalCount={overallTotal}
      scopedCompanyCount={scopedCompanies.length}
      resetKey={resetKey}
      exportState={exportState}
      onExport={onExport}
      skeletonHeights={SKELETON_HEIGHTS}
      detailTitle="Chi tiết xếp loại theo công ty"
      detailAllTabLabel="Tất cả mức điểm"
      detailCategories={detailCategories}
      buildDetailRows={buildDetailRows}
      formatHitAriaLabel={formatHitAriaLabel}
      getTooltipMeta={getTooltipMeta}
    />
  );
}
