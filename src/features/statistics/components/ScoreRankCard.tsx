"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRightIcon,
  BarChartIcon,
  CheckIcon,
  DownloadIcon,
} from "@radix-ui/react-icons";
import {
  buildFullScoreCompanyDetails,
  computeNiceYAxis,
  formatPercent,
  type ChartCompanySeries,
  type ScoreChartCategory,
  type ScoreRankStatRow,
  type StatisticalCompanyDto,
} from "../types";
import {
  ChartCompanyDetailDialog,
  type DetailCategoryTab,
} from "./ChartCompanyDetailDialog";

type ExportState = "idle" | "loading" | "complete";

interface ScoreRankCardProps {
  categories: readonly ScoreChartCategory[];
  companySeries: readonly ChartCompanySeries[];
  rawRows: readonly ScoreRankStatRow[];
  scopedCompanies: readonly StatisticalCompanyDto[];
  companyMap: ReadonlyMap<number, StatisticalCompanyDto>;
  companyColorMap: ReadonlyMap<number, string>;
  overallTotal: number;
  rankedTotal: number;
  scopeSummary: string;
  resetKey?: string;
  loading: boolean;
  exportState: ExportState;
  onExport: () => void;
}

const SVG_W = 640;
const SVG_H = 276;
const PAD = { top: 24, right: 16, bottom: 54, left: 44 };
const PLOT_W = SVG_W - PAD.left - PAD.right;
const PLOT_H = SVG_H - PAD.top - PAD.bottom;
const BASELINE_Y = PAD.top + PLOT_H;

function roundedTopBarPath(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): string {
  const rad = Math.max(0, Math.min(r, w / 2, h));
  if (rad === 0) {
    return `M ${x} ${y} H ${x + w} V ${y + h} H ${x} Z`;
  }
  return [
    `M ${x} ${y + h}`,
    `V ${y + rad}`,
    `Q ${x} ${y} ${x + rad} ${y}`,
    `H ${x + w - rad}`,
    `Q ${x + w} ${y} ${x + w} ${y + rad}`,
    `V ${y + h}`,
    "Z",
  ].join(" ");
}

function PercentChartIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden="true">
      <circle cx="4.5" cy="4.5" r="1.6" stroke="currentColor" strokeWidth="1.35" />
      <circle cx="10.5" cy="10.5" r="1.6" stroke="currentColor" strokeWidth="1.35" />
      <path
        d="M11.5 3.5L3.5 11.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ScoreRankCard({
  categories,
  companySeries,
  rawRows,
  scopedCompanies,
  companyMap,
  companyColorMap,
  overallTotal,
  rankedTotal,
  scopeSummary,
  resetKey,
  loading,
  exportState,
  onExport,
}: ScoreRankCardProps) {
  const [chartMode, setChartMode] = useState<"column" | "percent">("column");
  const [isolatedKey, setIsolatedKey] = useState<string | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailCategoryKey, setDetailCategoryKey] = useState<string | null>(null);

  useEffect(() => {
    setIsolatedKey(null);
    setHoveredIndex(null);
  }, [resetKey]);

  const exporting = exportState === "loading";
  const hasData = overallTotal > 0 && categories.length > 0 && companySeries.length > 0;

  const activeIsolatedKey =
    isolatedKey && companySeries.some((s) => s.key === isolatedKey)
      ? isolatedKey
      : null;

  const activeSeries = useMemo(
    () =>
      activeIsolatedKey
        ? companySeries.filter((s) => s.key === activeIsolatedKey)
        : companySeries,
    [activeIsolatedKey, companySeries],
  );

  const countPeak = useMemo(() => {
    let peak = 0;
    for (const cat of categories) {
      for (const s of activeSeries) {
        const val = cat.values[s.key] ?? 0;
        if (val > peak) peak = val;
      }
    }
    return peak;
  }, [activeSeries, categories]);

  const countYAxis = useMemo(() => computeNiceYAxis(countPeak), [countPeak]);

  const activeOverallTotal = useMemo(() => {
    if (!activeIsolatedKey) return overallTotal;
    return categories.reduce(
      (sum, cat) => sum + (cat.values[activeIsolatedKey] ?? 0),
      0,
    );
  }, [activeIsolatedKey, categories, overallTotal]);

  const activeRankedTotal = useMemo(() => {
    if (!activeIsolatedKey) return rankedTotal;
    return categories.reduce(
      (sum, cat) =>
        sum + (cat.isUnranked ? 0 : (cat.values[activeIsolatedKey] ?? 0)),
      0,
    );
  }, [activeIsolatedKey, categories, rankedTotal]);

  const pctYAxis = useMemo(() => {
    if (chartMode !== "percent") return { max: 100, ticks: [0, 25, 50, 75, 100] };
    let maxPct = 0;
    for (const cat of categories) {
      const catTotal = activeSeries.reduce(
        (sum, s) => sum + (cat.values[s.key] ?? 0),
        0,
      );
      const pct = activeOverallTotal > 0 ? (catTotal / activeOverallTotal) * 100 : 0;
      if (pct > maxPct) maxPct = pct;
    }
    if (maxPct <= 50) return { max: 50, ticks: [0, 10, 20, 30, 40, 50] };
    if (maxPct <= 75) return { max: 75, ticks: [0, 25, 50, 75] };
    return { max: 100, ticks: [0, 25, 50, 75, 100] };
  }, [activeOverallTotal, activeSeries, categories, chartMode]);

  const yAxis = chartMode === "percent" ? pctYAxis : countYAxis;
  const bandW = PLOT_W / Math.max(categories.length, 1);

  const hoveredCategory =
    hoveredIndex != null && categories[hoveredIndex]
      ? categories[hoveredIndex]
      : null;

  const isolatedSeries = activeIsolatedKey ? (activeSeries[0] ?? null) : null;
  const hoveredTooltip = useMemo(() => {
    if (!hoveredCategory) return null;
    const rows = activeSeries
      .map((s) => ({ series: s, count: hoveredCategory.values[s.key] ?? 0 }))
      .filter((item) => item.count > 0);
    if (isolatedSeries) {
      const isoCount = hoveredCategory.values[isolatedSeries.key] ?? 0;
      const isoOverallPct =
        activeOverallTotal > 0 ? (isoCount / activeOverallTotal) * 100 : 0;
      const isoRankedPct =
        !hoveredCategory.isUnranked && activeRankedTotal > 0
          ? (isoCount / activeRankedTotal) * 100
          : null;
      return {
        labelPrefix: `Riêng ${isolatedSeries.company.code}:`,
        count: isoCount,
        overallPct: isoOverallPct,
        rankedPct: isoRankedPct,
        rows,
      };
    }
    return {
      labelPrefix: "Tổng:",
      count: hoveredCategory.total,
      overallPct: hoveredCategory.shareOfOverallPct,
      rankedPct: hoveredCategory.shareOfRankedPct,
      rows,
    };
  }, [
    activeOverallTotal,
    activeRankedTotal,
    activeSeries,
    hoveredCategory,
    isolatedSeries,
  ]);

  const tooltipAlignStyle = useMemo(() => {
    if (hoveredIndex == null || !categories.length) return undefined;
    const xPct = ((hoveredIndex + 0.5) / categories.length) * 100;
    if (hoveredIndex === 0 || xPct < 24) {
      return { left: "12px", transform: "none" };
    }
    if (hoveredIndex === categories.length - 1 || xPct > 76) {
      return { right: "12px", left: "auto", transform: "none" };
    }
    return { left: `${xPct.toFixed(1)}%`, transform: "translateX(-50%)" };
  }, [categories.length, hoveredIndex]);

  const activeCategoryKey =
    detailCategoryKey && categories.some((c) => c.key === detailCategoryKey)
      ? detailCategoryKey
      : null;

  const detailTabs = useMemo<DetailCategoryTab[]>(
    () =>
      categories.map((cat) => ({
        key: cat.key,
        label: cat.isUnranked ? cat.label : `Mức ${cat.label}`,
        fullLabel: cat.isUnranked
          ? "Chưa có điểm"
          : `Mức ${cat.label} — ${cat.subLabel}`,
        count: cat.total,
      })),
    [categories],
  );

  const fullDetailRows = useMemo(() => {
    if (!detailOpen) return [];
    return buildFullScoreCompanyDetails(
      rawRows,
      scopedCompanies,
      companyMap,
      activeCategoryKey,
      companyColorMap,
    );
  }, [
    activeCategoryKey,
    companyColorMap,
    companyMap,
    detailOpen,
    rawRows,
    scopedCompanies,
  ]);

  function openDetail(categoryKey: string | null) {
    setDetailCategoryKey(categoryKey);
    setHoveredIndex(null);
    setDetailOpen(true);
  }

  return (
    <article className="hr-stats__card" aria-labelledby="hr-stats-score-title">
      <div className="hr-stats__cardHeader">
        <div className="hr-stats__cardHeading">
          <div className="hr-stats__cardTitleRow">
            <span
              className="hr-stats__cardAccentIcon hr-stats__cardAccentIcon--purple"
              aria-hidden="true"
            >
              <BarChartIcon />
            </span>
            <h2 id="hr-stats-score-title">Phân bố xếp loại theo Total Score</h2>
          </div>
          <p>
            {loading
              ? "Đang tải phân bố mức điểm…"
              : hasData
                ? `Tổng số bản đánh giá (${scopeSummary}): ${overallTotal.toLocaleString("vi-VN")} · Đã chấm: ${rankedTotal.toLocaleString("vi-VN")}`
                : "Chưa có dữ liệu xếp loại"}
          </p>
        </div>

        <div className="hr-stats__cardControls">
          <div
            className="hr-stats__tabs hr-stats__tabs--sliding"
            data-active-index={chartMode === "column" ? 0 : 1}
            role="tablist"
            aria-label="Kiểu biểu đồ xếp loại"
          >
            <button
              type="button"
              role="tab"
              aria-selected={chartMode === "column"}
              className="hr-stats__tab"
              onClick={() => {
                setChartMode("column");
                setHoveredIndex(null);
              }}
            >
              <BarChartIcon aria-hidden="true" />
              <span>Biểu đồ cột</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={chartMode === "percent"}
              className="hr-stats__tab"
              onClick={() => {
                setChartMode("percent");
                setHoveredIndex(null);
              }}
            >
              <PercentChartIcon />
              <span>Biểu đồ %</span>
            </button>
          </div>

          <button
            type="button"
            className="hr-stats__btn hr-stats__export"
            data-ready={hasData}
            data-state={exportState}
            aria-busy={exporting}
            disabled={loading || !hasData || exporting}
            onClick={onExport}
            title="Xuất Excel phân bố xếp loại theo bộ lọc hiện tại"
          >
            <span className="hr-stats__exportGlyph" aria-hidden="true">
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
        </div>
      </div>

      {loading ? (
        <div className="hr-stats__columnSkeleton" aria-busy="true">
          {Array.from({ length: 5 }, (_, idx) => (
            <div key={idx} className="hr-stats__skeletonColWrap">
              <span
                className="hr-stats__skeleton hr-stats__skeletonCol"
                style={{ height: `${28 + idx * 14}%` }}
              />
              <span className="hr-stats__skeleton hr-stats__skeletonColLabel" />
            </div>
          ))}
        </div>
      ) : !hasData ? (
        <div className="hr-stats__emptyChart">
          <p>Không có dữ liệu xếp loại KPI cho kỳ và phạm vi công ty đã chọn.</p>
          {scopedCompanies.length > 0 && (
            <button
              type="button"
              className="hr-stats__detailLaunchBtn"
              onClick={() => openDetail(null)}
            >
              <span>Xem danh sách {scopedCompanies.length} công ty</span>
              <ArrowRightIcon aria-hidden="true" />
            </button>
          )}
        </div>
      ) : (
        <div key={chartMode} className="hr-stats__chartStage">
          <div
            className="hr-stats__svgWrap"
            onMouseLeave={() => setHoveredIndex(null)}
          >
            {hoveredCategory && hoveredTooltip && (
              <div
                className="hr-stats__chartTooltip"
                style={tooltipAlignStyle}
                role="status"
              >
                <div className="hr-stats__chartTooltipInner">
                  <div className="hr-stats__tooltipTitle">
                    {hoveredCategory.isUnranked
                      ? "Chưa có điểm"
                      : `Mức ${hoveredCategory.label} — ${hoveredCategory.subLabel}`}
                  </div>
                  <div className="hr-stats__tooltipSub">
                    {hoveredTooltip.labelPrefix}{" "}
                    <strong>{hoveredTooltip.count.toLocaleString("vi-VN")}</strong>{" "}
                    phiếu ({formatPercent(hoveredTooltip.overallPct)} tổng
                    {hoveredTooltip.rankedPct != null
                      ? ` · ${formatPercent(hoveredTooltip.rankedPct)} đã chấm`
                      : ""}
                    )
                  </div>
                  {hoveredTooltip.rows.length > 0 && (
                    <div className="hr-stats__tooltipRows">
                      {hoveredTooltip.rows.map(({ series: s, count }) => (
                        <div key={s.key} className="hr-stats__tooltipRow">
                          <span className="hr-stats__tooltipName">
                            <span
                              className="hr-stats__tooltipDot"
                              style={{ background: s.color }}
                            />
                            <span>{s.company.code}</span>
                          </span>
                          <strong>{count.toLocaleString("vi-VN")}</strong>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="hr-stats__tooltipHint">
                    Bấm cột để xem đủ {scopedCompanies.length} công ty
                  </div>
                </div>
              </div>
            )}

            <svg
              className="hr-stats__svgChart"
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              role="img"
              aria-label="Biểu đồ phân bố xếp loại theo Total Score và công ty"
            >
              {yAxis.ticks.map((tick) => {
                const y = BASELINE_Y - (tick / yAxis.max) * PLOT_H;
                return (
                  <g key={tick}>
                    <line
                      x1={PAD.left}
                      x2={SVG_W - PAD.right}
                      y1={y}
                      y2={y}
                      className={
                        tick === 0
                          ? "hr-stats__svgAxisLine"
                          : "hr-stats__svgGridLine"
                      }
                    />
                    <text
                      x={PAD.left - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="hr-stats__svgTick"
                    >
                      {chartMode === "percent" ? `${tick}%` : tick}
                    </text>
                  </g>
                );
              })}

              {categories.map((cat, idx) => {
                const bandX = PAD.left + idx * bandW;
                const centerX = bandX + bandW / 2;
                const isHovered = hoveredIndex === idx;

                return (
                  <g key={cat.key}>
                    <rect
                      x={bandX + 2}
                      y={PAD.top}
                      width={Math.max(10, bandW - 4)}
                      height={PLOT_H}
                      rx={8}
                      className="hr-stats__svgHoverBand"
                      data-active={isHovered || undefined}
                    />
                    <text
                      x={centerX}
                      y={BASELINE_Y + 18}
                      textAnchor="middle"
                      className="hr-stats__svgXLabel"
                    >
                      {cat.label}
                    </text>
                    <text
                      x={centerX}
                      y={BASELINE_Y + 33}
                      textAnchor="middle"
                      className="hr-stats__svgXSubLabel"
                    >
                      {cat.subLabel}
                    </text>
                  </g>
                );
              })}

              {chartMode === "column"
                ? categories.map((cat, idx) => {
                    const centerX = PAD.left + idx * bandW + bandW / 2;
                    const nonZeroSeries = activeSeries.filter(
                      (s) => (cat.values[s.key] ?? 0) > 0,
                    );
                    if (!nonZeroSeries.length) return null;

                    const countN = nonZeroSeries.length;
                    const gap = countN > 4 ? 2 : 4;
                    const barW = Math.min(
                      24,
                      Math.max(6, (bandW * 0.72 - (countN - 1) * gap) / countN),
                    );
                    const groupW = countN * barW + (countN - 1) * gap;
                    const startX = centerX - groupW / 2;
                    const delay = `${Math.min(idx, 4) * 24}ms`;

                    return (
                      <g key={`col-${cat.key}`}>
                        {nonZeroSeries.map((s, sIdx) => {
                          const val = cat.values[s.key] ?? 0;
                          const rawH = (val / yAxis.max) * PLOT_H;
                          const barH = Math.max(4, rawH);
                          const x = startX + sIdx * (barW + gap);
                          const y = BASELINE_Y - barH;
                          return (
                            <path
                              key={s.key}
                              d={roundedTopBarPath(
                                x,
                                y,
                                barW,
                                barH,
                                Math.min(4, barW / 2),
                              )}
                              fill={s.color}
                              className="hr-stats__svgBar"
                              style={{ animationDelay: delay }}
                            />
                          );
                        })}
                      </g>
                    );
                  })
                : categories.map((cat, idx) => {
                    const centerX = PAD.left + idx * bandW + bandW / 2;
                    const colW = Math.min(44, bandW * 0.56);
                    const x = centerX - colW / 2;
                    const delay = `${Math.min(idx, 4) * 24}ms`;

                    const nonZeroSegments = activeSeries
                      .map((s) => ({
                        series: s,
                        count: cat.values[s.key] ?? 0,
                      }))
                      .filter((entry) => entry.count > 0);

                    const catCount = nonZeroSegments.reduce(
                      (sum, entry) => sum + entry.count,
                      0,
                    );
                    const catPct =
                      activeOverallTotal > 0 ? (catCount / activeOverallTotal) * 100 : 0;

                    if (!nonZeroSegments.length || !activeOverallTotal) {
                      return (
                        <text
                          key={`pct-zero-${cat.key}`}
                          x={centerX}
                          y={BASELINE_Y - 7}
                          textAnchor="middle"
                          className="hr-stats__svgBarValue hr-stats__svgBarValue--muted"
                        >
                          0%
                        </text>
                      );
                    }

                    const totalColH = Math.min(
                      PLOT_H,
                      Math.max(4, (catPct / yAxis.max) * PLOT_H),
                    );
                    const minSeg = nonZeroSegments.length * 2 <= totalColH ? 2 : 0;
                    const rawHeights = nonZeroSegments.map((entry) =>
                      Math.max(minSeg, (entry.count / catCount) * totalColH),
                    );
                    const rawSum = rawHeights.reduce((sum, val) => sum + val, 0);
                    const scale =
                      rawSum > totalColH && rawSum > 0 ? totalColH / rawSum : 1;

                    let currentBottomY = BASELINE_Y;
                    const segments = nonZeroSegments.map((entry, segIdx) => {
                      const targetH = rawHeights[segIdx] * scale;
                      const isTop = segIdx === nonZeroSegments.length - 1;
                      const nextY = isTop
                        ? Math.max(PAD.top, BASELINE_Y - totalColH)
                        : Math.max(PAD.top, currentBottomY - targetH);
                      const segH = Math.max(0, currentBottomY - nextY);
                      currentBottomY = nextY;
                      return {
                        key: entry.series.key,
                        color: entry.series.color,
                        y: nextY,
                        h: segH,
                        isTop,
                      };
                    });

                    return (
                      <g key={`pct-${cat.key}`}>
                        <g
                          className="hr-stats__svgStackCol"
                          style={{ animationDelay: delay }}
                        >
                          {segments.map((seg) => (
                            <path
                              key={seg.key}
                              d={roundedTopBarPath(
                                x,
                                seg.y,
                                colW,
                                seg.h,
                                seg.isTop ? Math.min(4, colW / 2, seg.h) : 0,
                              )}
                              fill={seg.color}
                              className="hr-stats__svgBar hr-stats__svgBar--stacked"
                            />
                          ))}
                        </g>
                        <text
                          x={centerX}
                          y={Math.max(12, currentBottomY - 6)}
                          textAnchor="middle"
                          className="hr-stats__svgBarValue"
                        >
                          {formatPercent(catPct)}
                        </text>
                      </g>
                    );
                  })}

              {categories.map((cat, idx) => {
                const bandX = PAD.left + idx * bandW;
                return (
                  <rect
                    key={`hit-${cat.key}`}
                    x={bandX}
                    y={PAD.top}
                    width={bandW}
                    height={PLOT_H + 36}
                    fill="transparent"
                    className="hr-stats__svgHitTarget"
                    role="button"
                    tabIndex={0}
                    aria-label={`${cat.isUnranked ? "Chưa có điểm" : `Mức ${cat.label}`}: ${cat.total} phiếu — Bấm để xem chi tiết công ty`}
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onFocus={() => setHoveredIndex(idx)}
                    onBlur={() =>
                      setHoveredIndex((prev) => (prev === idx ? null : prev))
                    }
                    onClick={() => openDetail(cat.key)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        openDetail(cat.key);
                      }
                    }}
                  />
                );
              })}
            </svg>
          </div>

          <div className="hr-stats__companyLegend" aria-label="Chú giải công ty">
            <div className="hr-stats__legendChips">
              {companySeries.map((s) => {
                const isSelected = activeIsolatedKey === s.key;
                const isDimmed = Boolean(activeIsolatedKey && !isSelected);
                return (
                  <button
                    key={s.key}
                    type="button"
                    className="hr-stats__legendChip"
                    data-selected={isSelected || undefined}
                    data-dimmed={isDimmed || undefined}
                    aria-pressed={s.isAggregate ? undefined : isSelected}
                    title={
                      s.isAggregate
                        ? `${s.company.name} — Bấm để xem chi tiết đầy đủ tất cả công ty`
                        : `${s.company.name} — Bấm để ${isSelected ? "hiện lại tất cả" : "lọc riêng đơn vị này"}`
                    }
                    onClick={() => {
                      if (s.isAggregate) {
                        openDetail(null);
                        return;
                      }
                      setIsolatedKey((prev) => (prev === s.key ? null : s.key));
                    }}
                  >
                    <span
                      className="hr-stats__legendChipDot"
                      style={{ background: s.color }}
                      aria-hidden="true"
                    />
                    <span>{s.company.code}</span>
                    <strong className="hr-stats__legendChipCount">
                      {s.total.toLocaleString("vi-VN")}
                    </strong>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="hr-stats__detailLaunchBtn"
              title="Xem chi tiết đầy đủ tất cả công ty"
              onClick={() => openDetail(null)}
            >
              <span>Tất cả ({scopedCompanies.length})</span>
              <ArrowRightIcon aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <ChartCompanyDetailDialog
        open={detailOpen}
        accent="purple"
        title="Chi tiết xếp loại theo công ty"
        allTabLabel="Tất cả mức điểm"
        allCount={overallTotal}
        categories={detailTabs}
        selectedCategoryKey={activeCategoryKey}
        onSelectCategory={setDetailCategoryKey}
        rows={fullDetailRows}
        onClose={() => setDetailOpen(false)}
      />
    </article>
  );
}
