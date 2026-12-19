"use client";

import React, { useEffect, useMemo, useState, type ReactNode } from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { BarChart3, Check, Download, ListFilter } from "lucide-react";
import { AppButton } from "@/components/ds";
import type { ExcelExportState } from "../hooks/useExcelExport";
import type { ChartCompanySeries, CompanyDetailRow } from "../types";
import { buildSmoothPath, computeNiceYAxis, roundedTopBarPath } from "../utils/chartTransforms";
import { formatAxisTick, formatPercent, formatStatNumber } from "../utils/formatters";
import { ChartCompanyDetailDialog, type ChartDetailCategoryTab } from "./ChartCompanyDetailDialog";

export type ChartSecondaryMode = "line" | "percent";

export interface StatisticalChartDatum {
  key: string;
  label: string;
  axisLines: string[];
  subLabel?: string;
  total: number;
  values: Record<string, number>;
  isUnranked?: boolean;
}

export interface StatisticalChartTooltipMeta {
  title: string;
  valueLabel: string;
  summaryText: string;
}

export interface StatisticalChartCardProps {
  loading: boolean;
  accent: "blue" | "purple";
  title: string;
  headerIcon: ReactNode;
  subtitle: string;
  emptyText: string;
  svgAriaLabel: string;
  modeAriaLabel: string;
  secondaryMode: ChartSecondaryMode;
  secondaryModeLabel: string;
  secondaryModeIcon: ReactNode;
  categories: StatisticalChartDatum[];
  companySeries: ChartCompanySeries[];
  totalCount: number;
  scopedCompanyCount: number;
  resetKey: string;
  exportState: ExcelExportState;
  onExport: () => void;
  skeletonHeights: number[];
  detailTitle: string;
  detailAllTabLabel: string;
  detailCategories: ChartDetailCategoryTab[];
  buildDetailRows: (categoryKey: string | null) => CompanyDetailRow[];
  formatHitAriaLabel: (cat: StatisticalChartDatum) => string;
  getTooltipMeta: (
    cat: StatisticalChartDatum,
    isolatedSeries: ChartCompanySeries | null,
    activeSeries: ChartCompanySeries[],
  ) => StatisticalChartTooltipMeta;
}

const SVG_W = 640;
const SVG_H = 276;
const PAD = { top: 24, right: 16, bottom: 54, left: 44 };
const PLOT_W = SVG_W - PAD.left - PAD.right;
const PLOT_H = SVG_H - PAD.top - PAD.bottom;
const BASELINE_Y = PAD.top + PLOT_H;

interface ChartStageProps {
  svgAriaLabel: string;
  chartMode: "primary" | "secondary";
  secondaryMode: ChartSecondaryMode;
  categories: StatisticalChartDatum[];
  activeSeries: ChartCompanySeries[];
  isolatedSeries: ChartCompanySeries | null;
  scopedCompanyCount: number;
  resetKey: string;
  onSelectCategory: (key: string) => void;
  formatHitAriaLabel: (cat: StatisticalChartDatum) => string;
  getTooltipMeta: StatisticalChartCardProps["getTooltipMeta"];
}

/** Isolates high-frequency hover state & precomputes SVG geometry independently from the card chrome. */
const ChartStage = React.memo(function ChartStage({
  svgAriaLabel,
  chartMode,
  secondaryMode,
  categories,
  activeSeries,
  isolatedSeries,
  scopedCompanyCount,
  resetKey,
  onSelectCategory,
  formatHitAriaLabel,
  getTooltipMeta,
}: ChartStageProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  useEffect(() => {
    setHoveredIndex(null);
  }, [resetKey, chartMode]);

  const activeOverallTotal = useMemo(() => {
    if (!isolatedSeries) {
      return categories.reduce((sum, cat) => sum + cat.total, 0);
    }
    return categories.reduce((sum, cat) => sum + (cat.values[isolatedSeries.key] ?? 0), 0);
  }, [categories, isolatedSeries]);

  const countYAxis = useMemo(() => {
    let peak = 0;
    for (const cat of categories) {
      for (const s of activeSeries) {
        const val = cat.values[s.key] ?? 0;
        if (val > peak) peak = val;
      }
    }
    return computeNiceYAxis(peak, 5);
  }, [activeSeries, categories]);

  const pctYAxis = useMemo(() => {
    if (secondaryMode !== "percent") return null;
    let maxPct = 0;
    for (const cat of categories) {
      const catVal = isolatedSeries ? (cat.values[isolatedSeries.key] ?? 0) : cat.total;
      const pct = activeOverallTotal > 0 ? (catVal / activeOverallTotal) * 100 : 0;
      if (pct > maxPct) maxPct = pct;
    }
    if (maxPct <= 50) return { max: 50, ticks: [0, 10, 20, 30, 40, 50] };
    if (maxPct <= 75) return { max: 75, ticks: [0, 25, 50, 75] };
    return { max: 100, ticks: [0, 25, 50, 75, 100] };
  }, [activeOverallTotal, categories, isolatedSeries, secondaryMode]);

  const isPercentView = chartMode === "secondary" && secondaryMode === "percent";
  const isLineView = chartMode === "secondary" && secondaryMode === "line";
  const yAxis = isPercentView && pctYAxis ? pctYAxis : countYAxis;
  const bandW = categories.length > 0 ? PLOT_W / categories.length : PLOT_W;

  const columnGroups = useMemo(() => {
    if (chartMode !== "primary") return [];
    return categories.map((cat, cIdx) => {
      const nonZero = activeSeries.filter((s) => (cat.values[s.key] ?? 0) > 0);
      if (!nonZero.length) return { key: cat.key, bars: [] };
      const countN = nonZero.length;
      const gap = countN > 4 ? 2 : 4;
      const barW = Math.min(24, Math.max(6, (bandW * 0.72 - (countN - 1) * gap) / countN));
      const groupW = countN * barW + (countN - 1) * gap;
      const startX = PAD.left + cIdx * bandW + (bandW - groupW) / 2;

      return {
        key: cat.key,
        delayMs: `${Math.min(cIdx, 5) * 24}ms`,
        bars: nonZero.map((s, sIdx) => {
          const val = cat.values[s.key] ?? 0;
          const h = Math.max(4, (val / yAxis.max) * PLOT_H);
          const x = startX + sIdx * (barW + gap);
          const y = BASELINE_Y - h;
          return {
            seriesKey: s.key,
            color: s.color,
            d: roundedTopBarPath(x, y, barW, h),
          };
        }),
      };
    });
  }, [activeSeries, bandW, categories, chartMode, yAxis.max]);

  const linePaths = useMemo(() => {
    if (!isLineView) return [];
    return activeSeries.map((s, sIdx) => {
      const pts = categories.map((cat, cIdx) => {
        const val = cat.values[s.key] ?? 0;
        return {
          x: PAD.left + (cIdx + 0.5) * bandW,
          y: BASELINE_Y - (val / yAxis.max) * PLOT_H,
          val,
        };
      });
      return {
        key: s.key,
        color: s.color,
        delayMs: `${Math.min(sIdx, 4) * 35}ms`,
        d: buildSmoothPath(pts),
        pts,
      };
    });
  }, [activeSeries, bandW, categories, isLineView, yAxis.max]);

  const percentGroups = useMemo(() => {
    if (!isPercentView) return [];
    return categories.map((cat, cIdx) => {
      const cx = PAD.left + (cIdx + 0.5) * bandW;
      const nonZero = activeSeries.filter((s) => (cat.values[s.key] ?? 0) > 0);
      const catVal = isolatedSeries ? (cat.values[isolatedSeries.key] ?? 0) : cat.total;
      const catPct = activeOverallTotal > 0 ? (catVal / activeOverallTotal) * 100 : 0;

      if (catVal <= 0 || !nonZero.length) {
        return { key: cat.key, empty: true as const, cx };
      }

      const colW = Math.min(44, bandW * 0.56);
      const x = cx - colW / 2;
      const totalColH = Math.max(4, (catPct / yAxis.max) * PLOT_H);
      const minSegH = totalColH >= nonZero.length * 2 ? 2 : 0;
      const adjusted = nonZero.map((s) => {
        const rawH = ((cat.values[s.key] ?? 0) / catVal) * totalColH;
        return { series: s, h: Math.max(minSegH, rawH) };
      });
      const sumH = adjusted.reduce((sum, seg) => sum + seg.h, 0);
      const scale = sumH > 0 ? totalColH / sumH : 1;

      let cursorY = BASELINE_Y;
      const segments = adjusted.map((seg, segIdx) => {
        const segH = seg.h * scale;
        const segY = cursorY - segH;
        cursorY = segY;
        const isTop = segIdx === adjusted.length - 1;
        return {
          seriesKey: seg.series.key,
          color: seg.series.color,
          isTop,
          x,
          y: segY,
          w: colW,
          h: segH,
          d: isTop ? roundedTopBarPath(x, segY, colW, segH) : "",
        };
      });

      return {
        key: cat.key,
        empty: false as const,
        cx,
        delayMs: `${Math.min(cIdx, 5) * 24}ms`,
        pctLabelY: Math.max(PAD.top - 6, BASELINE_Y - totalColH - 6),
        pctLabel: formatPercent(catPct),
        segments,
      };
    });
  }, [activeOverallTotal, activeSeries, bandW, categories, isPercentView, isolatedSeries, yAxis.max]);

  const hoveredCat = hoveredIndex != null ? categories[hoveredIndex] ?? null : null;
  const tooltipAlign = useMemo<"left" | "center" | "right">(() => {
    if (hoveredIndex == null || !categories.length) return "center";
    if (hoveredIndex === 0) return "left";
    if (hoveredIndex === categories.length - 1) return "right";
    const xPct = ((hoveredIndex + 0.5) / categories.length) * 100;
    if (xPct < 24) return "left";
    if (xPct > 76) return "right";
    return "center";
  }, [categories.length, hoveredIndex]);

  const tooltipMeta = useMemo(
    () => (hoveredCat ? getTooltipMeta(hoveredCat, isolatedSeries, activeSeries) : null),
    [activeSeries, getTooltipMeta, hoveredCat, isolatedSeries],
  );

  return (
    <div className="relative w-full overflow-visible" onMouseLeave={() => setHoveredIndex(null)}>
      <svg
        viewBox={`0 0 ${SVG_W} ${SVG_H}`}
        className="block h-auto w-full select-none"
        role="img"
        aria-label={svgAriaLabel}
      >
        {/* Y-axis gridlines & labels */}
        {yAxis.ticks.map((tick) => {
          const y = BASELINE_Y - (tick / yAxis.max) * PLOT_H;
          return (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={SVG_W - PAD.right}
                y1={y}
                y2={y}
                className={tick === 0 ? "ds-stats-axis-base" : "ds-stats-axis-grid"}
              />
              <text x={PAD.left - 8} y={y + 4} textAnchor="end" className="ds-stats-axis-tick">
                {isPercentView ? `${tick}%` : formatAxisTick(tick)}
              </text>
            </g>
          );
        })}

        {/* Hover band */}
        {hoveredIndex != null ? (
          <rect
            x={PAD.left + hoveredIndex * bandW + 2}
            y={PAD.top}
            width={Math.max(0, bandW - 4)}
            height={PLOT_H}
            rx={8}
            className="ds-stats-hover-band"
          />
        ) : null}

        {/* Data series */}
        {chartMode === "primary"
          ? columnGroups.map((group) =>
              group.bars.length > 0 ? (
                <g key={group.key}>
                  {group.bars.map((bar) => (
                    <path
                      key={bar.seriesKey}
                      d={bar.d}
                      fill={bar.color}
                      className="ds-stats-bar"
                      style={{ animationDelay: group.delayMs }}
                    />
                  ))}
                </g>
              ) : null,
            )
          : isLineView
            ? (
              <g>
                {hoveredIndex != null ? (
                  <line
                    x1={PAD.left + (hoveredIndex + 0.5) * bandW}
                    x2={PAD.left + (hoveredIndex + 0.5) * bandW}
                    y1={PAD.top}
                    y2={BASELINE_Y}
                    className="ds-stats-crosshair"
                  />
                ) : null}
                {linePaths.map((series) => (
                  <g key={series.key} style={{ animationDelay: series.delayMs }}>
                    <path
                      d={series.d}
                      fill="none"
                      stroke={series.color}
                      strokeWidth={2.4}
                      strokeLinecap="round"
                      className="ds-stats-line"
                    />
                    {series.pts.map((pt, pIdx) => (
                      <circle
                        key={pIdx}
                        cx={pt.x}
                        cy={pt.y}
                        r={hoveredIndex === pIdx ? 5 : pt.val > 0 ? 4 : 2.5}
                        fill={series.color}
                        className="ds-stats-point"
                      />
                    ))}
                  </g>
                ))}
              </g>
            )
            : percentGroups.map((group) =>
                group.empty ? (
                  <text
                    key={group.key}
                    x={group.cx}
                    y={BASELINE_Y - 7}
                    textAnchor="middle"
                    className="ds-stats-axis-tick"
                  >
                    0%
                  </text>
                ) : (
                  <g key={group.key}>
                    {group.segments.map((seg) =>
                      seg.isTop ? (
                        <path
                          key={seg.seriesKey}
                          d={seg.d}
                          fill={seg.color}
                          className="ds-stats-bar"
                          style={{ animationDelay: group.delayMs }}
                        />
                      ) : (
                        <rect
                          key={seg.seriesKey}
                          x={seg.x}
                          y={seg.y}
                          width={seg.w}
                          height={seg.h}
                          fill={seg.color}
                          className="ds-stats-bar"
                          style={{ animationDelay: group.delayMs }}
                        />
                      ),
                    )}
                    <text
                      x={group.cx}
                      y={group.pctLabelY}
                      textAnchor="middle"
                      className="ds-stats-pct-label"
                    >
                      {group.pctLabel}
                    </text>
                  </g>
                ),
              )}

        {/* X-axis labels */}
        {categories.map((cat, cIdx) => {
          const cx = PAD.left + (cIdx + 0.5) * bandW;
          return (
            <g key={cat.key}>
              <text
                x={cx}
                y={BASELINE_Y + 18}
                textAnchor="middle"
                className="ds-stats-axis-label"
                data-active={hoveredIndex === cIdx ? "true" : "false"}
              >
                {cat.axisLines.map((line, lIdx) => (
                  <tspan key={lIdx} x={cx} dy={lIdx === 0 ? 0 : 14}>
                    {line}
                  </tspan>
                ))}
              </text>
              {cat.subLabel ? (
                <text
                  x={cx}
                  y={BASELINE_Y + 33}
                  textAnchor="middle"
                  className="ds-stats-axis-sublabel"
                >
                  {cat.subLabel}
                </text>
              ) : null}
            </g>
          );
        })}

        {/* Interactive column hit targets */}
        {categories.map((cat, cIdx) => (
          <rect
            key={cat.key}
            x={PAD.left + cIdx * bandW}
            y={PAD.top}
            width={bandW}
            height={PLOT_H + PAD.bottom}
            fill="transparent"
            role="button"
            tabIndex={0}
            aria-label={formatHitAriaLabel(cat)}
            className="ds-stats-hit-target cursor-pointer outline-none"
            onMouseEnter={() => setHoveredIndex(cIdx)}
            onFocus={() => setHoveredIndex(cIdx)}
            onBlur={() => setHoveredIndex(null)}
            onClick={() => onSelectCategory(cat.key)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectCategory(cat.key);
              }
            }}
          />
        ))}
      </svg>

      {/* Floating hover tooltip */}
      {hoveredCat && tooltipMeta && hoveredIndex != null ? (
        <div
          className="pointer-events-none absolute top-2 z-20 min-w-[196px] max-w-[min(268px,calc(100%-16px))] rounded-[12px] border border-[var(--color-border-emphasized)] bg-card px-3 py-2.5 shadow-[0_14px_28px_-12px_var(--shell-shadow-strong),0_4px_10px_-4px_var(--shell-shadow-soft)] data-[align=center]:-translate-x-1/2 data-[align=left]:right-auto data-[align=left]:left-2 data-[align=left]:translate-x-0 data-[align=right]:right-2 data-[align=right]:left-auto data-[align=right]:translate-x-0"
          data-align={tooltipAlign}
          style={
            tooltipAlign === "center"
              ? { left: `${((hoveredIndex + 0.5) / categories.length) * 100}%` }
              : undefined
          }
        >
          <div className="text-xs font-bold text-primary">{tooltipMeta.title}</div>
          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-1.5 text-xs">
            <span className="text-secondary">{tooltipMeta.valueLabel}</span>
            <span className="font-bold tabular-nums text-primary">{tooltipMeta.summaryText}</span>
          </div>
          <div className="mt-1.5 flex flex-col gap-1">
            {activeSeries
              .filter((s) => (hoveredCat.values[s.key] ?? 0) > 0)
              .map((s) => (
                <div
                  key={s.key}
                  className="flex items-center justify-between gap-3 text-[11.5px]"
                >
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-secondary">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: s.color }}
                    />
                    <span className="truncate">{s.company.code}</span>
                  </span>
                  <strong className="tabular-nums text-primary">
                    {formatStatNumber(hoveredCat.values[s.key] ?? 0)}
                  </strong>
                </div>
              ))}
          </div>
          <div className="mt-1.5 border-t border-border pt-1 text-[10.5px] text-secondary">
            Bấm cột để xem đủ {scopedCompanyCount} công ty
          </div>
        </div>
      ) : null}
    </div>
  );
});

export const StatisticalChartCard = React.memo(function StatisticalChartCard({
  loading,
  accent,
  title,
  headerIcon,
  subtitle,
  emptyText,
  svgAriaLabel,
  modeAriaLabel,
  secondaryMode,
  secondaryModeLabel,
  secondaryModeIcon,
  categories,
  companySeries,
  totalCount,
  scopedCompanyCount,
  resetKey,
  exportState,
  onExport,
  skeletonHeights,
  detailTitle,
  detailAllTabLabel,
  detailCategories,
  buildDetailRows,
  formatHitAriaLabel,
  getTooltipMeta,
}: StatisticalChartCardProps) {
  const [chartMode, setChartMode] = useState<"primary" | "secondary">("primary");
  const [isolatedKey, setIsolatedKey] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailCategoryKey, setDetailCategoryKey] = useState<string | null>(null);

  useEffect(() => {
    setIsolatedKey(null);
  }, [resetKey]);

  const activeSeries = useMemo(() => {
    if (!isolatedKey) return companySeries;
    const found = companySeries.filter((s) => s.key === isolatedKey);
    return found.length > 0 ? found : companySeries;
  }, [companySeries, isolatedKey]);

  const isolatedSeries = useMemo(
    () => (isolatedKey ? companySeries.find((s) => s.key === isolatedKey) ?? null : null),
    [companySeries, isolatedKey],
  );

  const detailRows = useMemo(
    () => (detailOpen ? buildDetailRows(detailCategoryKey) : []),
    [buildDetailRows, detailCategoryKey, detailOpen],
  );

  const openDetailFor = (key: string | null) => {
    setDetailCategoryKey(key);
    setDetailOpen(true);
  };

  const hasData = categories.length > 0 && totalCount > 0;
  const exporting = exportState === "loading";

  return (
    <section className="ds-stats-card flex min-w-0 flex-col gap-3.5 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="ds-section-icon shrink-0" data-tone={accent}>
            {headerIcon}
          </span>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold text-primary">{title}</h2>
            {subtitle ? (
              <span className="inline-flex items-center rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-secondary">
                {subtitle}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="group/mode relative inline-grid shrink-0 grid-cols-2 rounded-[10px] border border-border bg-[var(--color-background-muted)] p-[3px]"
            data-active-index={chartMode === "primary" ? 0 : 1}
            role="group"
            aria-label={modeAriaLabel}
          >
            <span
              className="pointer-events-none absolute top-[3px] bottom-[3px] left-[3px] w-[calc(50%-3px)] rounded-[7px] border border-border bg-card shadow-[0_1px_3px_-1px_var(--shell-shadow-soft)] transition-transform duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-data-[active-index=1]/mode:translate-x-full"
              aria-hidden="true"
            />
            <button
              type="button"
              aria-pressed={chartMode === "primary"}
              data-active={chartMode === "primary" ? "true" : "false"}
              onClick={() => setChartMode("primary")}
              className="relative z-[1] inline-flex cursor-pointer items-center justify-center gap-[5px] whitespace-nowrap rounded-[7px] border-0 bg-transparent px-2.5 py-[5px] text-xs font-semibold leading-[1.25] text-secondary transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-accent)] data-[active=true]:text-primary"
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cột</span>
            </button>
            <button
              type="button"
              aria-pressed={chartMode === "secondary"}
              data-active={chartMode === "secondary" ? "true" : "false"}
              onClick={() => setChartMode("secondary")}
              className="relative z-[1] inline-flex cursor-pointer items-center justify-center gap-[5px] whitespace-nowrap rounded-[7px] border-0 bg-transparent px-2.5 py-[5px] text-xs font-semibold leading-[1.25] text-secondary transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-accent)] data-[active=true]:text-primary"
            >
              {secondaryModeIcon}
              <span>{secondaryModeLabel}</span>
            </button>
          </div>

          <AppButton
            label={
              exportState === "loading"
                ? "Đang xuất…"
                : exportState === "complete"
                  ? "Đã xuất"
                  : "Xuất Excel"
            }
            variant="secondary"
            size="sm"
            icon={
              exportState === "complete" ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )
            }
            isLoading={exporting}
            isDisabled={loading || !hasData || exporting}
            onClick={onExport}
          />
        </div>
      </div>

      {loading ? (
        <div className="flex h-[276px] items-end justify-around gap-4 rounded-xl border border-border bg-muted/20 px-6 pb-8 pt-6">
          {skeletonHeights.map((h, idx) => (
            <div key={idx} className="flex flex-1 flex-col items-center gap-2">
              <Skeleton width="68%" height={Math.round((h / 100) * 180)} index={idx} />
              <Skeleton width="72%" height={12} index={idx + 5} />
            </div>
          ))}
        </div>
      ) : !hasData ? (
        <div className="flex min-h-[248px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-muted/20 px-4 py-8 text-center">
          <p className="text-sm font-medium text-secondary">{emptyText}</p>
          {scopedCompanyCount > 0 ? (
            <AppButton
              label={`Xem danh sách ${scopedCompanyCount} công ty`}
              variant="secondary"
              size="sm"
              icon={<ListFilter className="h-3.5 w-3.5" />}
              onClick={() => openDetailFor(null)}
            />
          ) : null}
        </div>
      ) : (
        <>
          <ChartStage
            svgAriaLabel={svgAriaLabel}
            chartMode={chartMode}
            secondaryMode={secondaryMode}
            categories={categories}
            activeSeries={activeSeries}
            isolatedSeries={isolatedSeries}
            scopedCompanyCount={scopedCompanyCount}
            resetKey={resetKey}
            onSelectCategory={openDetailFor}
            formatHitAriaLabel={formatHitAriaLabel}
            getTooltipMeta={getTooltipMeta}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {companySeries.map((s) => {
                const isIsolated = isolatedKey === s.key;
                const isDimmed = Boolean(isolatedKey) && !isIsolated;
                return (
                  <button
                    key={s.key}
                    type="button"
                    data-active={isIsolated ? "true" : "false"}
                    data-dimmed={isDimmed ? "true" : "false"}
                    onClick={() => {
                      if (s.isAggregate) {
                        openDetailFor(null);
                      } else {
                        setIsolatedKey((prev) => (prev === s.key ? null : s.key));
                      }
                    }}
                    title={
                      s.isAggregate
                        ? `${s.company.name} — bấm để xem toàn bộ`
                        : `${s.company.name} — bấm để lọc riêng trên biểu đồ`
                    }
                    className="ds-stats-legend-chip"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: s.color }}
                      aria-hidden="true"
                    />
                    <span>{s.company.code}</span>
                    <strong className="tabular-nums">{formatStatNumber(s.total)}</strong>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => openDetailFor(null)}
              className="ds-stats-legend-chip"
            >
              <ListFilter className="h-3 w-3" aria-hidden="true" />
              <span>Tất cả ({scopedCompanyCount})</span>
            </button>
          </div>
        </>
      )}

      <ChartCompanyDetailDialog
        open={detailOpen}
        accent={accent}
        title={detailTitle}
        allTabLabel={detailAllTabLabel}
        allCount={totalCount}
        categories={detailCategories}
        selectedCategoryKey={detailCategoryKey}
        onSelectCategory={setDetailCategoryKey}
        rows={detailRows}
        onClose={() => setDetailOpen(false)}
      />
    </section>
  );
});
