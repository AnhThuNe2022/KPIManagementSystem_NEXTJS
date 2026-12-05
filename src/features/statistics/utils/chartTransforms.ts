import { CHART_COMPANY_COLORS, CORE_SCORE_TIERS, OTHERS_SERIES_COLOR } from "../constants";
import type {
  ChartCompanySeries,
  ResolvedCompanyMeta,
  ScoreChartCategory,
  ScoreRankStatRow,
  StatisticalCompanyDto,
  StatusChartCategory,
  StatusStatRow,
  StatusTone,
} from "../types";
import { classifyStatusTone } from "./analytics";
import { resolveCompanyMeta } from "./companyMeta";
import { shortenStatusAxisLabel } from "./formatters";

export function roundedTopBarPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h);
  const x2 = x + w;
  const y2 = y + h;
  return `M ${x} ${y2} L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} L ${x2 - r} ${y} Q ${x2} ${y} ${x2} ${y + r} L ${x2} ${y2} Z`;
}

/** Shared cubic-bezier path builder for both line chart series and KPI sparklines. */
export function buildSmoothPath(pts: ReadonlyArray<{ x: number; y: number }>): string {
  if (!pts.length) return "";
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i += 1) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const midX = ((prev.x + curr.x) / 2).toFixed(1);
    d += ` C ${midX} ${prev.y.toFixed(1)}, ${midX} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }
  return d;
}

export function buildSparklinePath(
  points: number[],
  width = 86,
  height = 28,
): { linePath: string; areaPath: string } {
  const padX = 2;
  const padY = 3;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;

  if (points.length < 2) {
    const y = padY + usableH * 0.55;
    const linePath = `M ${padX} ${y} L ${width - padX} ${y}`;
    const areaPath = `${linePath} L ${width - padX} ${height} L ${padX} ${height} Z`;
    return { linePath, areaPath };
  }

  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min;
  const coords = points.map((v, idx) => {
    const x = padX + (idx / (points.length - 1)) * usableW;
    const norm = span === 0 ? 0.45 : (v - min) / span;
    const y = padY + (1 - norm) * usableH;
    return { x, y };
  });

  const linePath = buildSmoothPath(coords);
  const last = coords[coords.length - 1];
  const areaPath = `${linePath} L ${last.x.toFixed(1)} ${height} L ${coords[0].x.toFixed(1)} ${height} Z`;
  return { linePath, areaPath };
}

export function computeNiceYAxis(
  maxValue: number,
  tickCount = 5,
): { max: number; ticks: number[] } {
  if (!Number.isFinite(maxValue) || maxValue <= 0) {
    return { max: 5, ticks: [0, 1, 2, 3, 4, 5] };
  }
  const roughStep = maxValue / Math.max(1, tickCount);
  const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const normalized = roughStep / magnitude;
  let niceUnit = 1;
  if (normalized > 5) niceUnit = 10;
  else if (normalized > 2) niceUnit = 5;
  else if (normalized > 1) niceUnit = 2;

  const step = Math.max(1, niceUnit * magnitude);
  const max = Math.ceil(maxValue / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step * 0.001; v += step) {
    ticks.push(Math.round(v * 100) / 100);
  }
  return { max, ticks };
}

export function buildChartCompanySeries(
  statusRows: StatusStatRow[],
  scoreRows: ScoreRankStatRow[],
  companyMap: Map<number, StatisticalCompanyDto>,
  maxVisible = 6,
): ChartCompanySeries[] {
  const totals = new Map<
    number,
    { company: ResolvedCompanyMeta; statusTotal: number; scoreTotal: number }
  >();

  for (const row of statusRows) {
    const count = Number(row.count) || 0;
    if (count <= 0) continue;
    let entry = totals.get(row.companyId);
    if (!entry) {
      entry = {
        company: resolveCompanyMeta(row.companyId, row.companyName, companyMap),
        statusTotal: 0,
        scoreTotal: 0,
      };
      totals.set(row.companyId, entry);
    }
    entry.statusTotal += count;
  }

  for (const row of scoreRows) {
    const count = Number(row.count) || 0;
    if (count <= 0) continue;
    let entry = totals.get(row.companyId);
    if (!entry) {
      entry = {
        company: resolveCompanyMeta(row.companyId, row.companyName, companyMap),
        statusTotal: 0,
        scoreTotal: 0,
      };
      totals.set(row.companyId, entry);
    }
    entry.scoreTotal += count;
  }

  const ranked = Array.from(totals.values())
    .map((entry) => ({
      company: entry.company,
      total: entry.statusTotal > 0 ? entry.statusTotal : entry.scoreTotal,
    }))
    .sort((a, b) => b.total - a.total || a.company.name.localeCompare(b.company.name, "vi"));

  const visible: ChartCompanySeries[] = ranked.slice(0, maxVisible).map((entry, idx) => ({
    key: String(entry.company.id),
    company: entry.company,
    color: CHART_COMPANY_COLORS[idx % CHART_COMPANY_COLORS.length],
    total: entry.total,
  }));

  if (ranked.length > maxVisible) {
    const rest = ranked.slice(maxVisible);
    const restTotal = rest.reduce((sum, item) => sum + item.total, 0);
    visible.push({
      key: "others",
      company: {
        id: -1,
        name: `Các công ty khác (${rest.length} đơn vị)`,
        code: `+${rest.length} khác`,
      },
      color: OTHERS_SERIES_COLOR,
      total: restTotal,
      isAggregate: true,
    });
  }

  return visible;
}

export function projectCompanySeriesForRows(
  sharedSeries: ChartCompanySeries[],
  rows: Array<{ companyId: number; count: number }>,
): ChartCompanySeries[] {
  const directKeys = new Set(sharedSeries.filter((s) => !s.isAggregate).map((s) => s.key));
  const totalsByKey = new Map<string, number>();

  for (const row of rows) {
    const count = Number(row.count) || 0;
    if (count <= 0) continue;
    const idKey = String(row.companyId);
    const targetKey = directKeys.has(idKey) ? idKey : "others";
    totalsByKey.set(targetKey, (totalsByKey.get(targetKey) ?? 0) + count);
  }

  return sharedSeries
    .map((series) => ({
      ...series,
      total: totalsByKey.get(series.key) ?? 0,
    }))
    .filter((series) => series.total > 0);
}

export function buildStatusChartData(
  rows: StatusStatRow[],
  series: ChartCompanySeries[],
): StatusChartCategory[] {
  const directKeys = new Set(series.filter((s) => !s.isAggregate).map((s) => s.key));
  const map = new Map<
    string,
    {
      key: string;
      label: string;
      statusOrder: number;
      tone: StatusTone;
      total: number;
      values: Record<string, number>;
    }
  >();

  let grandTotal = 0;
  for (const row of rows) {
    const count = Number(row.count) || 0;
    if (count <= 0) continue;
    grandTotal += count;
    const label = row.status?.trim() || "Không xác định";
    const statusOrder = Number(row.statusOrder) || 0;
    const key = `${statusOrder}::${label.toLocaleLowerCase("vi")}`;
    let cat = map.get(key);
    if (!cat) {
      cat = {
        key,
        label,
        statusOrder,
        tone: classifyStatusTone(label, statusOrder),
        total: 0,
        values: {},
      };
      map.set(key, cat);
    }
    const idKey = String(row.companyId);
    const targetKey = directKeys.has(idKey) ? idKey : "others";
    cat.total += count;
    cat.values[targetKey] = (cat.values[targetKey] ?? 0) + count;
  }

  return Array.from(map.values())
    .sort((a, b) => a.statusOrder - b.statusOrder || a.label.localeCompare(b.label, "vi"))
    .map((cat) => ({
      ...cat,
      shortLabel: shortenStatusAxisLabel(cat.label),
      sharePct: grandTotal > 0 ? (cat.total / grandTotal) * 100 : 0,
    }));
}

export function buildScoreChartData(
  rows: ScoreRankStatRow[],
  series: ChartCompanySeries[],
): ScoreChartCategory[] {
  const directKeys = new Set(series.filter((s) => !s.isAggregate).map((s) => s.key));
  const coreByRank = new Map(CORE_SCORE_TIERS.map((t) => [t.rank, t]));
  const buckets = new Map<
    string,
    {
      key: string;
      label: string;
      subLabel: string;
      isUnranked: boolean;
      total: number;
      values: Record<string, number>;
    }
  >();

  for (const tier of CORE_SCORE_TIERS) {
    buckets.set(tier.rank, {
      key: tier.rank,
      label: tier.label,
      subLabel: tier.shortLabel,
      isUnranked: false,
      total: 0,
      values: {},
    });
  }

  let unrankedTotal = 0;
  const unrankedValues: Record<string, number> = {};
  let overallTotal = 0;
  let rankedTotal = 0;

  for (const row of rows) {
    const count = Number(row.count) || 0;
    if (count <= 0) continue;
    overallTotal += count;
    const rawRank = (row.rank ?? "").trim();
    const idKey = String(row.companyId);
    const targetKey = directKeys.has(idKey) ? idKey : "others";

    if (!rawRank) {
      unrankedTotal += count;
      unrankedValues[targetKey] = (unrankedValues[targetKey] ?? 0) + count;
      continue;
    }

    rankedTotal += count;
    let bucket = buckets.get(rawRank);
    if (!bucket) {
      const core = coreByRank.get(rawRank);
      bucket = {
        key: rawRank,
        label: core?.label ?? rawRank,
        subLabel: core?.shortLabel ?? "Khác",
        isUnranked: false,
        total: 0,
        values: {},
      };
      buckets.set(rawRank, bucket);
    }
    bucket.total += count;
    bucket.values[targetKey] = (bucket.values[targetKey] ?? 0) + count;
  }

  const rankedList: ScoreChartCategory[] = Array.from(buckets.values())
    .filter((b) => coreByRank.has(b.key) || b.total > 0)
    .sort((a, b) => {
      const na = Number.parseFloat(a.key);
      const nb = Number.parseFloat(b.key);
      if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
      return a.key.localeCompare(b.key, "vi");
    })
    .map((b) => ({
      ...b,
      shareOfOverallPct: overallTotal > 0 ? (b.total / overallTotal) * 100 : 0,
      shareOfRankedPct: rankedTotal > 0 ? (b.total / rankedTotal) * 100 : 0,
    }));

  if (unrankedTotal > 0) {
    rankedList.unshift({
      key: "unranked",
      label: "Chưa chấm",
      subLabel: "Chưa có điểm",
      isUnranked: true,
      total: unrankedTotal,
      values: unrankedValues,
      shareOfOverallPct: overallTotal > 0 ? (unrankedTotal / overallTotal) * 100 : 0,
      shareOfRankedPct: null,
    });
  }

  return rankedList;
}
