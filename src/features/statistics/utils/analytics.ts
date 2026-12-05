import {
  CHART_COMPANY_COLORS,
  FIXED_SCORE_ORDER,
  OTHERS_SERIES_COLOR,
  SCORE_BREAKDOWN_COLOR,
  STATUS_TONE_COLOR,
} from "../constants";
import type {
  CompanyDetailBadge,
  CompanyDetailRow,
  CompanyStatusAggregate,
  DetailPresenceFilter,
  KpiSummaryMetrics,
  LeaderboardAnalytics,
  LeaderboardCompanyShare,
  RankedTopEmployee,
  ResolvedCompanyMeta,
  ScoreRankStatRow,
  StatisticalCompanyDto,
  StatusStatRow,
  StatusTone,
  TopEmployeeStatRow,
} from "../types";
import { resolveCompanyMeta } from "./companyMeta";
import { getInitials, normalizeSearchText, shortenStatusAxisLabel } from "./formatters";

export function classifyStatusTone(status: string, statusOrder: number): StatusTone {
  const norm = (status ?? "").normalize("NFC").trim().toLocaleLowerCase("vi");
  if (/từ chối|reject/.test(norm)) return "rejected";
  if (/nháp|draft/.test(norm)) return "draft";
  if (/đang tổng hợp|đang duyệt|đang rà soát|chờ duyệt|reviewing/.test(norm)) return "reviewing";
  if (/đã đánh giá xong|đã duyệt|hoàn tất|over/.test(norm)) return "done";
  if (statusOrder === 6) return "rejected";
  if (statusOrder === 1) return "draft";
  return "reviewing";
}

export function groupCompanyStatusStats(
  rows: StatusStatRow[],
  companyMap: Map<number, StatisticalCompanyDto>,
): CompanyStatusAggregate[] {
  const byCompany = new Map<number, CompanyStatusAggregate>();
  for (const row of rows) {
    const count = Number(row.count) || 0;
    if (count <= 0) continue;
    let agg = byCompany.get(row.companyId);
    if (!agg) {
      agg = {
        company: resolveCompanyMeta(row.companyId, row.companyName, companyMap),
        total: 0,
        byTone: { draft: 0, reviewing: 0, done: 0, rejected: 0 },
        statuses: [],
      };
      byCompany.set(row.companyId, agg);
    }
    const tone = classifyStatusTone(row.status, row.statusOrder);
    const label = row.status?.trim() || "Không xác định";
    const key = `${row.statusOrder}::${label.toLocaleLowerCase("vi")}`;
    agg.total += count;
    agg.byTone[tone] += count;
    const existing = agg.statuses.find((s) => s.key === key);
    if (existing) {
      existing.count += count;
    } else {
      agg.statuses.push({
        key,
        label,
        tone,
        statusOrder: Number(row.statusOrder) || 0,
        count,
      });
    }
  }
  return Array.from(byCompany.values())
    .map((agg) => ({
      ...agg,
      statuses: agg.statuses.sort(
        (a, b) => a.statusOrder - b.statusOrder || a.label.localeCompare(b.label, "vi"),
      ),
    }))
    .sort((a, b) => b.total - a.total || a.company.name.localeCompare(b.company.name, "vi"));
}

export function computeKpiSummary(
  statusRows: StatusStatRow[],
  scoreRows: ScoreRankStatRow[],
  allCompaniesCount: number,
  selectedCompanyCount: number,
): KpiSummaryMetrics {
  let statusTotal = 0;
  let completedCount = 0;
  let rejectedCount = 0;
  const activeCompanies = new Set<number>();

  for (const row of statusRows) {
    const count = Number(row.count) || 0;
    if (count <= 0) continue;
    statusTotal += count;
    if (Number.isFinite(row.companyId)) activeCompanies.add(row.companyId);
    const tone = classifyStatusTone(row.status, row.statusOrder);
    if (tone === "done") completedCount += count;
    if (tone === "rejected") rejectedCount += count;
  }

  let scoreTotal = 0;
  let unrankedCount = 0;
  let rankedTotal = 0;
  let rank10Count = 0;

  for (const row of scoreRows) {
    const count = Number(row.count) || 0;
    if (count <= 0) continue;
    scoreTotal += count;
    if (Number.isFinite(row.companyId)) activeCompanies.add(row.companyId);
    const rank = (row.rank ?? "").trim();
    if (!rank) {
      unrankedCount += count;
    } else {
      rankedTotal += count;
      if (rank === "1.0") rank10Count += count;
    }
  }

  return {
    totalReviews: statusTotal || scoreTotal,
    statusTotal,
    scoreTotal,
    activeCompanyCount: activeCompanies.size,
    scopeCompanyCount: selectedCompanyCount > 0 ? selectedCompanyCount : allCompaniesCount,
    completedCount,
    completedPct: statusTotal > 0 ? (completedCount / statusTotal) * 100 : 0,
    rejectedCount,
    rejectedPct: statusTotal > 0 ? (rejectedCount / statusTotal) * 100 : 0,
    rank10Count,
    rankedTotal,
    rank10Pct: rankedTotal > 0 ? (rank10Count / rankedTotal) * 100 : 0,
    unrankedCount,
  };
}

export function rankTopEmployees(
  rows: TopEmployeeStatRow[],
  companyMap: Map<number, StatisticalCompanyDto>,
): RankedTopEmployee[] {
  const indexed = rows.map((row, idx) => ({
    row,
    idx,
    score: Number.isFinite(Number(row.totalScore)) ? Number(row.totalScore) : 0,
  }));
  indexed.sort((a, b) => b.score - a.score || a.idx - b.idx);

  const ranks: number[] = [];
  for (let i = 0; i < indexed.length; i += 1) {
    if (i > 0 && Math.abs(indexed[i].score - indexed[i - 1].score) < 1e-6) {
      ranks.push(ranks[i - 1]);
    } else {
      ranks.push(i + 1);
    }
  }

  const rankCounts = new Map<number, number>();
  for (const r of ranks) {
    rankCounts.set(r, (rankCounts.get(r) ?? 0) + 1);
  }

  return indexed.map(({ row, idx, score }, i) => {
    const rank = ranks[i];
    const isTied = (rankCounts.get(rank) ?? 0) > 1;
    const fullName = row.fullName?.trim() || "—";
    const systemCode = row.systemCode?.trim() || "—";
    const company = resolveCompanyMeta(
      row.companyId,
      row.companyName ?? row.comanyName,
      companyMap,
    );
    return {
      key: `${row.userId || idx}-${row.companyId}-${idx}`,
      userId: row.userId,
      fullName,
      systemCode,
      totalScore: score,
      rank,
      isTied,
      rankLabel: isTied ? `=${rank}` : `#${rank}`,
      initials: getInitials(fullName),
      company,
      searchText: normalizeSearchText(`${fullName} ${systemCode} ${company.code} ${company.name}`),
    };
  });
}

export function computeLeaderboardAnalytics(
  employees: RankedTopEmployee[],
  companyColorMap: Map<number, string>,
): LeaderboardAnalytics {
  if (!employees.length) {
    return {
      topScore: 0,
      minScore: 0,
      avgScore: 0,
      spread: 0,
      showDotPlot: false,
      axisMin: 0,
      axisMax: 100,
      avgPosPct: 0,
      companyShares: [],
    };
  }

  let topScore = -Infinity;
  let minScore = Infinity;
  let scoreSum = 0;
  for (const emp of employees) {
    if (emp.totalScore > topScore) topScore = emp.totalScore;
    if (emp.totalScore < minScore) minScore = emp.totalScore;
    scoreSum += emp.totalScore;
  }
  const avgScore = scoreSum / employees.length;
  const spread = Math.max(0, topScore - minScore);
  const showDotPlot = employees.length >= 2 && spread > 0.001;

  let axisMin = 0;
  let axisMax = 100;
  if (spread <= 2) {
    axisMin = Math.max(0, Math.floor((minScore - 0.15) * 2) / 2);
    axisMax = Math.ceil(topScore * 2) / 2;
    if (topScore <= 100) axisMax = Math.min(100, axisMax);
  } else if (spread <= 10) {
    axisMin = Math.max(0, Math.floor(minScore - 0.5));
    axisMax = Math.ceil(topScore);
  } else {
    axisMin = Math.max(0, Math.floor(minScore / 5) * 5);
    axisMax = Math.ceil(topScore / 5) * 5;
  }
  if (axisMax <= axisMin) axisMax = axisMin + 1;

  const avgPosPct = Math.max(
    0,
    Math.min(100, ((avgScore - axisMin) / (axisMax - axisMin)) * 100),
  );

  const usedColors = new Set(companyColorMap.values());
  let colorCursor = 0;
  const nextFallbackColor = () => {
    for (let i = 0; i < CHART_COMPANY_COLORS.length; i += 1) {
      const candidate = CHART_COMPANY_COLORS[(colorCursor + i) % CHART_COMPANY_COLORS.length];
      if (!usedColors.has(candidate)) {
        usedColors.add(candidate);
        colorCursor = (colorCursor + i + 1) % CHART_COMPANY_COLORS.length;
        return candidate;
      }
    }
    const chosen = CHART_COMPANY_COLORS[colorCursor % CHART_COMPANY_COLORS.length];
    colorCursor += 1;
    return chosen;
  };

  const shareMap = new Map<number, LeaderboardCompanyShare>();
  for (const emp of employees) {
    const existing = shareMap.get(emp.company.id);
    if (existing) {
      existing.count += 1;
      existing.bestRank = Math.min(existing.bestRank, emp.rank);
    } else {
      shareMap.set(emp.company.id, {
        company: emp.company,
        count: 1,
        sharePct: 0,
        color: companyColorMap.get(emp.company.id) ?? nextFallbackColor(),
        bestRank: emp.rank,
      });
    }
  }

  const companyShares = Array.from(shareMap.values())
    .map((entry) => ({
      ...entry,
      sharePct: (entry.count / employees.length) * 100,
    }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.bestRank - b.bestRank ||
        a.company.name.localeCompare(b.company.name, "vi"),
    );

  return {
    topScore,
    minScore,
    avgScore,
    spread,
    showDotPlot,
    axisMin,
    axisMax,
    avgPosPct,
    companyShares,
  };
}

function buildFullCompanyDetails<TRow extends { companyId: number; companyName: string; count: number }>(
  rows: TRow[],
  scopedCompanies: StatisticalCompanyDto[],
  companyMap: Map<number, StatisticalCompanyDto>,
  categoryKey: string | null,
  companyColorMap: Map<number, string>,
  extractItem: (row: TRow) => {
    itemKey: string;
    label: string;
    color: string;
    order: number;
  },
  orderKeys?: readonly string[],
): CompanyDetailRow[] {
  const buckets = new Map<number, { company: ResolvedCompanyMeta; color: string; count: number }>();
  for (const comp of scopedCompanies) {
    if (!Number.isFinite(comp.id)) continue;
    buckets.set(comp.id, {
      company: resolveCompanyMeta(comp.id, comp.companyName, companyMap),
      color: companyColorMap.get(comp.id) ?? OTHERS_SERIES_COLOR,
      count: 0,
    });
  }

  const breakdowns = new Map<
    number,
    Map<string, { label: string; count: number; color: string; order: number }>
  >();
  let total = 0;

  for (const row of rows) {
    const count = Number(row.count) || 0;
    if (count <= 0) continue;
    const item = extractItem(row);
    if (categoryKey !== null && item.itemKey !== categoryKey) continue;

    let bucket = buckets.get(row.companyId);
    if (!bucket) {
      bucket = {
        company: resolveCompanyMeta(row.companyId, row.companyName, companyMap),
        color: companyColorMap.get(row.companyId) ?? OTHERS_SERIES_COLOR,
        count: 0,
      };
      buckets.set(row.companyId, bucket);
    }
    bucket.count += count;
    total += count;

    if (categoryKey === null) {
      let bd = breakdowns.get(row.companyId);
      if (!bd) {
        bd = new Map();
        breakdowns.set(row.companyId, bd);
      }
      const existing = bd.get(item.itemKey);
      if (existing) {
        existing.count += count;
      } else {
        bd.set(item.itemKey, {
          label: item.label,
          count,
          color: item.color,
          order: item.order,
        });
      }
    }
  }

  return Array.from(buckets.values())
    .map((bucket) => {
      let badges: CompanyDetailBadge[] = [];
      if (categoryKey === null) {
        const bd = breakdowns.get(bucket.company.id);
        if (bd) {
          if (orderKeys) {
            for (const key of orderKeys) {
              const entry = bd.get(key);
              if (entry && entry.count > 0) {
                badges.push({ label: entry.label, count: entry.count, color: entry.color });
              }
            }
            for (const [extraKey, entry] of bd.entries()) {
              if (!orderKeys.includes(extraKey) && entry.count > 0) {
                badges.push({ label: entry.label, count: entry.count, color: entry.color });
              }
            }
          } else {
            badges = Array.from(bd.values())
              .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label, "vi"))
              .map(({ label, count, color }) => ({ label, count, color }));
          }
        }
      }
      return {
        company: bucket.company,
        color: bucket.color,
        count: bucket.count,
        sharePct: total > 0 ? (bucket.count / total) * 100 : 0,
        hasData: bucket.count > 0,
        breakdown: badges,
      };
    })
    .sort((a, b) => b.count - a.count || a.company.name.localeCompare(b.company.name, "vi"));
}

export function buildFullStatusCompanyDetails(
  rows: StatusStatRow[],
  scopedCompanies: StatisticalCompanyDto[],
  companyMap: Map<number, StatisticalCompanyDto>,
  categoryKey: string | null,
  companyColorMap: Map<number, string>,
): CompanyDetailRow[] {
  return buildFullCompanyDetails(
    rows,
    scopedCompanies,
    companyMap,
    categoryKey,
    companyColorMap,
    (row) => {
      const label = row.status?.trim() || "Không xác định";
      const order = Number(row.statusOrder) || 0;
      const tone = classifyStatusTone(label, order);
      return {
        itemKey: `${order}::${label.toLocaleLowerCase("vi")}`,
        label: shortenStatusAxisLabel(label),
        color: STATUS_TONE_COLOR[tone],
        order,
      };
    },
  );
}

export function buildFullScoreCompanyDetails(
  rows: ScoreRankStatRow[],
  scopedCompanies: StatisticalCompanyDto[],
  companyMap: Map<number, StatisticalCompanyDto>,
  categoryKey: string | null,
  companyColorMap: Map<number, string>,
): CompanyDetailRow[] {
  return buildFullCompanyDetails(
    rows,
    scopedCompanies,
    companyMap,
    categoryKey,
    companyColorMap,
    (row) => {
      const rawRank = (row.rank ?? "").trim();
      const itemKey = rawRank || "unranked";
      return {
        itemKey,
        label: itemKey === "unranked" ? "Chưa chấm" : `Mức ${itemKey}`,
        color: SCORE_BREAKDOWN_COLOR[itemKey] ?? "var(--ribbon-purple-dot)",
        order: 0,
      };
    },
    FIXED_SCORE_ORDER,
  );
}

export function filterCompanyDetailRows(
  rows: CompanyDetailRow[],
  presence: DetailPresenceFilter,
  query: string,
): {
  items: CompanyDetailRow[];
  allCount: number;
  activeCount: number;
  zeroCount: number;
} {
  const normQuery = normalizeSearchText(query);
  const queryMatched = normQuery
    ? rows.filter((row) =>
        normalizeSearchText(`${row.company.code} ${row.company.name}`).includes(normQuery),
      )
    : rows;

  const activeCount = queryMatched.filter((r) => r.hasData).length;
  const zeroCount = queryMatched.length - activeCount;

  const items =
    presence === "active"
      ? queryMatched.filter((r) => r.hasData)
      : presence === "zero"
        ? queryMatched.filter((r) => !r.hasData)
        : queryMatched;

  return {
    items,
    allCount: queryMatched.length,
    activeCount,
    zeroCount,
  };
}
