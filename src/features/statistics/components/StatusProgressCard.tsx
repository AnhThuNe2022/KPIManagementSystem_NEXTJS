"use client";

import React, { useCallback, useMemo } from "react";
import { BarChart3, TrendingUp } from "lucide-react";
import type { ExcelExportState } from "../hooks/useExcelExport";
import type {
  ChartCompanySeries,
  StatisticalCompanyDto,
  StatusChartCategory,
  StatusStatRow,
} from "../types";
import { buildFullStatusCompanyDetails } from "../utils/analytics";
import { formatPercent, formatStatNumber, splitSvgAxisLines } from "../utils/formatters";
import {
  StatisticalChartCard,
  type StatisticalChartDatum,
  type StatisticalChartTooltipMeta,
} from "./StatisticalChartCard";

interface StatusProgressCardProps {
  loading: boolean;
  scopeSummary: string;
  totalCount: number;
  categories: StatusChartCategory[];
  companySeries: ChartCompanySeries[];
  rawRows: StatusStatRow[];
  scopedCompanies: StatisticalCompanyDto[];
  companyMap: Map<number, StatisticalCompanyDto>;
  companyColorMap: Map<number, string>;
  resetKey: string;
  exportState: ExcelExportState;
  onExport: () => void;
}

const SKELETON_HEIGHTS = [62, 88, 44, 76, 52];

export function StatusProgressCard({
  loading,
  scopeSummary,
  totalCount,
  categories,
  companySeries,
  rawRows,
  scopedCompanies,
  companyMap,
  companyColorMap,
  resetKey,
  exportState,
  onExport,
}: StatusProgressCardProps) {
  const hasData = categories.length > 0 && totalCount > 0;

  const chartCategories = useMemo<StatisticalChartDatum[]>(
    () =>
      categories.map((cat) => ({
        key: cat.key,
        label: cat.label,
        axisLines: splitSvgAxisLines(cat.shortLabel, 13),
        total: cat.total,
        values: cat.values,
      })),
    [categories],
  );

  const detailCategories = useMemo(
    () => categories.map((c) => ({ key: c.key, label: c.shortLabel, count: c.total })),
    [categories],
  );

  const buildDetailRows = useCallback(
    (categoryKey: string | null) =>
      buildFullStatusCompanyDetails(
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
      `${cat.label}: ${formatStatNumber(cat.total)} phiếu. Bấm để xem chi tiết từng công ty.`,
    [],
  );

  const getTooltipMeta = useCallback(
    (
      cat: StatisticalChartDatum,
      isolatedSeries: ChartCompanySeries | null,
    ): StatisticalChartTooltipMeta => {
      const grandTotal = isolatedSeries
        ? categories.reduce((sum, item) => sum + (item.values[isolatedSeries.key] ?? 0), 0)
        : totalCount;
      const val = isolatedSeries ? (cat.values[isolatedSeries.key] ?? 0) : cat.total;
      const pct = grandTotal > 0 ? (val / grandTotal) * 100 : 0;
      return {
        title: cat.label,
        valueLabel: isolatedSeries ? `Riêng ${isolatedSeries.company.code}:` : "Tổng:",
        summaryText: `${formatStatNumber(val)} (${formatPercent(pct)})`,
      };
    },
    [categories, totalCount],
  );

  return (
    <StatisticalChartCard
      loading={loading}
      accent="blue"
      title="Thống kê bản đánh giá theo trạng thái"
      headerIcon={<BarChart3 className="h-4 w-4" aria-hidden="true" />}
      subtitle={
        loading
          ? "Đang tải phân bố trạng thái…"
          : hasData
            ? `Tổng số bản đánh giá (${scopeSummary}): ${formatStatNumber(totalCount)}`
            : "Chưa có bản đánh giá cho bộ lọc hiện tại"
      }
      emptyText="Chưa có dữ liệu trạng thái đánh giá cho phạm vi đã chọn."
      svgAriaLabel="Biểu đồ thống kê bản đánh giá theo trạng thái"
      modeAriaLabel="Chế độ biểu đồ trạng thái"
      secondaryMode="line"
      secondaryModeLabel="Đường"
      secondaryModeIcon={<TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />}
      categories={chartCategories}
      companySeries={companySeries}
      totalCount={totalCount}
      scopedCompanyCount={scopedCompanies.length}
      resetKey={resetKey}
      exportState={exportState}
      onExport={onExport}
      skeletonHeights={SKELETON_HEIGHTS}
      detailTitle="Chi tiết tiến độ theo công ty"
      detailAllTabLabel="Tất cả trạng thái"
      detailCategories={detailCategories}
      buildDetailRows={buildDetailRows}
      formatHitAriaLabel={formatHitAriaLabel}
      getTooltipMeta={getTooltipMeta}
    />
  );
}
