"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRightIcon,
  BarChartIcon,
  CheckIcon,
  DownloadIcon,
} from "@radix-ui/react-icons";
import {
  buildFullStatusCompanyDetails,
  computeNiceYAxis,
  formatPercent,
  splitSvgAxisLines,
  type ChartCompanySeries,
  type StatisticalCompanyDto,
  type StatusChartCategory,
  type StatusStatRow,
} from "../types";
import {
  ChartCompanyDetailDialog,
  type DetailCategoryTab,
} from "./ChartCompanyDetailDialog";

type ExportState = "idle" | "loading" | "complete";

interface StatusProgressCardProps {
  categories: readonly StatusChartCategory[];
  companySeries: readonly ChartCompanySeries[];
  rawRows: readonly StatusStatRow[];
  scopedCompanies: readonly StatisticalCompanyDto[];
  companyMap: ReadonlyMap<number, StatisticalCompanyDto>;
  companyColorMap: ReadonlyMap<number, string>;
  totalCount: number;
  scopeSummary: string;
  resetKey?: string;
  loading: boolean;
  exportState: ExportState;
  onExport: () => void;
}

const SVG_W = 640;
const SVG_H = 276;
const PAD = { top: 20, right: 16, bottom: 54, left: 42 };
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

function buildSmoothSeriesPath(
  points: ReadonlyArray<{ x: number; y: number }>,
): string {
  if (!points.length) return "";
  if (points.length === 1) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  }
  let path = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    const ctrlX = ((prev.x + curr.x) / 2).toFixed(1);
    path += ` C ${ctrlX} ${prev.y.toFixed(1)}, ${ctrlX} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }
  return path;
}

function LineChartIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden="true">
      <path
        d="M1.5 11.5L5.2 7.5L8.4 9.6L13.5 3.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="5.2" cy="7.5" r="1.2" fill="currentColor" />
      <circle cx="8.4" cy="9.6" r="1.2" fill="currentColor" />
      <circle cx="13.5" cy="3.5" r="1.2" fill="currentColor" />
    </svg>
  );
}

export function StatusProgressCard({
  categories,
  companySeries,
  rawRows,
  scopedCompanies,
  companyMap,
  companyColorMap,
  totalCount,
  scopeSummary,
  resetKey,
  loading,
  exportState,
  onExport,
}: StatusProgressCardProps) {
  const [chartMode, setChartMode] = useState<"column" | "line">("column");
  const [isolatedKey, setIsolatedKey] = useState<string | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailCategoryKey, setDetailCategoryKey] = useState<string | null>(null);

  useEffect(() => {
    setIsolatedKey(null);
    setHoveredIndex(null);
  }, [resetKey]);

  const exporting = exportState === "loading";
  const hasData = totalCount > 0 && categories.length > 0 && companySeries.length > 0;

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

  const maxValue = useMemo(() => {
    let peak = 0;
    for (const cat of categories) {
      for (const s of activeSeries) {
        const val = cat.values[s.key] ?? 0;
        if (val > peak) peak = val;
      }
    }
    return peak;
  }, [activeSeries, categories]);

  const yAxis = useMemo(() => computeNiceYAxis(maxValue), [maxValue]);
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
      const isoPct =
        isolatedSeries.total > 0 ? (isoCount / isolatedSeries.total) * 100 : 0;
      return {
        labelPrefix: `Riêng ${isolatedSeries.company.code}:`,
        count: isoCount,
        pct: isoPct,
        rows,
      };
    }
    return {
      labelPrefix: "Tổng:",
      count: hoveredCategory.total,
      pct: hoveredCategory.sharePct,
      rows,
    };
  }, [activeSeries, hoveredCategory, isolatedSeries]);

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
        label: cat.shortLabel,
        fullLabel: cat.label,
        count: cat.total,
      })),
    [categories],
  );

  const fullDetailRows = useMemo(() => {
    if (!detailOpen) return [];
    return buildFullStatusCompanyDetails(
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
    <article className="hr-stats__card" aria-labelledby="hr-stats-status-title">
      <div className="hr-stats__cardHeader">
        <div className="hr-stats__cardHeading">
          <div className="hr-stats__cardTitleRow">
            <span
              className="hr-stats__cardAccentIcon hr-stats__cardAccentIcon--blue"
              aria-hidden="true"
            >
              <BarChartIcon />
            </span>
            <h2 id="hr-stats-status-title">Thống kê bản đánh giá theo trạng thái</h2>
          </div>
          <p>
            {loading
              ? "Đang tải phân bố trạng thái…"
              : hasData
                ? `Tổng số bản đánh giá (${scopeSummary}): ${totalCount.toLocaleString("vi-VN")}`
                : "Chưa có dữ liệu trạng thái"}
          </p>
        </div>

        <div className="hr-stats__cardControls">
          <div
            className="hr-stats__tabs hr-stats__tabs--sliding"
            data-active-index={chartMode === "column" ? 0 : 1}
            role="tablist"
            aria-label="Kiểu biểu đồ trạng thái"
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
              aria-selected={chartMode === "line"}
              className="hr-stats__tab"
              onClick={() => {
                setChartMode("line");
                setHoveredIndex(null);
              }}
            >
              <LineChartIcon />
              <span>Biểu đồ đường</span>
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
            title="Xuất Excel thống kê trạng thái theo bộ lọc hiện tại"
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
                style={{ height: `${32 + ((idx * 17) % 52)}%` }}
              />
              <span className="hr-stats__skeleton hr-stats__skeletonColLabel" />
            </div>
          ))}
        </div>
      ) : !hasData ? (
        <div className="hr-stats__emptyChart">
          <p>Không có dữ liệu tiến độ đánh giá cho kỳ và phạm vi công ty đã chọn.</p>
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
                  <div className="hr-stats__tooltipTitle">{hoveredCategory.label}</div>
                  <div className="hr-stats__tooltipSub">
                    {hoveredTooltip.labelPrefix}{" "}
                    <strong>{hoveredTooltip.count.toLocaleString("vi-VN")}</strong>{" "}
                    phiếu ({formatPercent(hoveredTooltip.pct)})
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
              aria-label="Biểu đồ thống kê bản đánh giá theo trạng thái và công ty"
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
                      {tick}
                    </text>
                  </g>
                );
              })}

              {categories.map((cat, idx) => {
                const bandX = PAD.left + idx * bandW;
                const centerX = bandX + bandW / 2;
                const lines = splitSvgAxisLines(cat.shortLabel, 13);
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
                    {chartMode === "line" && isHovered && (
                      <line
                        x1={centerX}
                        x2={centerX}
                        y1={PAD.top}
                        y2={BASELINE_Y}
                        className="hr-stats__svgCrosshair"
                      />
                    )}
                    <text
                      x={centerX}
                      y={BASELINE_Y + 18}
                      textAnchor="middle"
                      className="hr-stats__svgXLabel"
                    >
                      {lines.map((line, lineIdx) => (
                        <tspan
                          key={lineIdx}
                          x={centerX}
                          dy={lineIdx === 0 ? 0 : 14}
                        >
                          {line}
                        </tspan>
                      ))}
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
                    const delay = `${Math.min(idx, 5) * 24}ms`;

                    return (
                      <g key={`bars-${cat.key}`}>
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
                : activeSeries.map((s, sIdx) => {
                    const points = categories.map((cat, idx) => {
                      const val = cat.values[s.key] ?? 0;
                      const x = PAD.left + idx * bandW + bandW / 2;
                      const y = BASELINE_Y - (val / yAxis.max) * PLOT_H;
                      return { x, y, val, key: cat.key };
                    });
                    const linePath = buildSmoothSeriesPath(points);
                    return (
                      <g
                        key={`line-${s.key}`}
                        className="hr-stats__svgLineSeries"
                        style={{ animationDelay: `${Math.min(sIdx, 4) * 35}ms` }}
                      >
                        <path
                          d={linePath}
                          fill="none"
                          stroke={s.color}
                          strokeWidth={2.4}
                          strokeLinecap="round"
                        />
                        {points.map((pt) => (
                          <circle
                            key={pt.key}
                            cx={pt.x}
                            cy={pt.y}
                            r={pt.val > 0 ? 4 : 2.5}
                            fill={s.color}
                            className="hr-stats__svgPoint"
                          />
                        ))}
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
                    aria-label={`${cat.label}: ${cat.total} phiếu (${formatPercent(cat.sharePct)}) — Bấm để xem chi tiết công ty`}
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
        accent="blue"
        title="Chi tiết tiến độ theo công ty"
        allTabLabel="Tất cả trạng thái"
        allCount={totalCount}
        categories={detailTabs}
        selectedCategoryKey={activeCategoryKey}
        onSelectCategory={setDetailCategoryKey}
        rows={fullDetailRows}
        onClose={() => setDetailOpen(false)}
      />
    </article>
  );
}
