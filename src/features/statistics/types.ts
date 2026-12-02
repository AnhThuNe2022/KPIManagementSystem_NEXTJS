import { companyLogos } from "@/features/company/companyLogos";
import { employeeInitials } from "@/features/reports/types";

export { employeeInitials };

export interface StatisticalEvaluationTypeDto {
  id: number;
  code?: string | null;
  name: string;
  description?: string | null;
  isActive?: boolean | null;
}

export interface StatisticalPeriodDto {
  id: number;
  name: string;
  periodType?: number | string | null;
  year?: number | null;
  month?: number | null;
  quarter?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  statusPeriod?: number | string | null;
}

export interface StatisticalCompanyDto {
  id: number;
  companyName: string;
  companyCode?: string | null;
  shortName?: string | null;
  isActive?: boolean | null;
}

export interface StatusStatRow {
  companyId: number;
  companyName: string;
  status: string;
  count: number;
  statusOrder: number;
}

export interface ScoreRankStatRow {
  companyId: number;
  companyName: string;
  rank: string;
  count: number;
}

export interface TopEmployeeStatRow {
  userId: string;
  fullName: string;
  systemCode?: string | null;
  totalScore: number;
  companyName?: string | null;
  comanyName?: string | null;
  companyId: number;
}

export type StatusTone = "draft" | "reviewing" | "done" | "rejected";
export type ScoreRankTone = "low" | "average" | "good" | "excellent" | "other";

export const STATUS_TONE_ORDER: readonly StatusTone[] = [
  "done",
  "reviewing",
  "draft",
  "rejected",
];

export const STATUS_TONE_META: Record<StatusTone, { label: string; shortLabel: string }> = {
  done: { label: "Đã duyệt / Xong", shortLabel: "Đã duyệt" },
  reviewing: { label: "Đang duyệt", shortLabel: "Đang duyệt" },
  draft: { label: "Nháp", shortLabel: "Nháp" },
  rejected: { label: "Bị từ chối", shortLabel: "Từ chối" },
};

export interface ScoreTierDefinition {
  rank: string;
  label: string;
  description: string;
  tone: ScoreRankTone;
}

export const CORE_SCORE_TIERS: readonly ScoreTierDefinition[] = [
  { rank: "0.3", label: "0.3", description: "Chưa đạt", tone: "low" },
  { rank: "0.8", label: "0.8", description: "Đạt yêu cầu", tone: "average" },
  { rank: "0.9", label: "0.9", description: "Khá / Tốt", tone: "good" },
  { rank: "1.0", label: "1.0", description: "Xuất sắc", tone: "excellent" },
];

export interface ResolvedCompanyMeta {
  id: number;
  name: string;
  code: string;
  logo?: string;
}

export interface CompanyBreakdownItem {
  company: ResolvedCompanyMeta;
  count: number;
  sharePct: number;
}

export interface StatusGroupItem {
  key: string;
  label: string;
  statusOrder: number;
  tone: StatusTone;
  totalCount: number;
  sharePct: number;
  companies: CompanyBreakdownItem[];
}

export interface CompanyStatusAggregate {
  company: ResolvedCompanyMeta;
  total: number;
  byTone: Record<StatusTone, number>;
  statuses: Array<{
    key: string;
    label: string;
    tone: StatusTone;
    statusOrder: number;
    count: number;
  }>;
  isAggregate?: boolean;
  aggregatedCount?: number;
}

export interface ScoreRankGroupItem {
  rank: string;
  label: string;
  description: string;
  tone: ScoreRankTone;
  count: number;
  sharePct: number;
  shareOfOverallPct: number;
  companies: CompanyBreakdownItem[];
}

export interface ScoreRankSummary {
  tiers: ScoreRankGroupItem[];
  rankedTotal: number;
  overallTotal: number;
  unrankedCount: number;
  unrankedSharePct: number;
  unrankedCompanies: CompanyBreakdownItem[];
}

export type ScoreBucketKey = "1.0" | "0.9" | "0.8" | "0.3" | "other" | "unranked";

export interface CompanyScoreAggregate {
  company: ResolvedCompanyMeta;
  total: number;
  rankedTotal: number;
  byRank: Record<ScoreBucketKey, number>;
  isAggregate?: boolean;
  aggregatedCount?: number;
}

export interface KpiSummaryMetrics {
  totalReviews: number;
  statusTotal: number;
  scoreTotal: number;
  activeCompanyCount: number;
  scopeCompanyCount: number;
  completedCount: number;
  completedPct: number;
  rejectedCount: number;
  rejectedPct: number;
  rank10Count: number;
  rankedTotal: number;
  rank10Pct: number;
  unrankedCount: number;
}

export interface RankedTopEmployee {
  key: string;
  userId: string;
  fullName: string;
  systemCode: string;
  totalScore: number;
  rank: number;
  isTied: boolean;
  rankLabel: string;
  initials: string;
  company: ResolvedCompanyMeta;
}

const STATS_COMPANY_LOGOS: Record<string, string> = {
  ...companyLogos,
  DCG: "/brand/deoca-icon.svg",
};

const CODE_STOP_WORDS = new Set([
  "công",
  "ty",
  "cp",
  "tnhh",
  "mtv",
  "tập",
  "đoàn",
  "cổ",
  "phần",
]);

function deriveFallbackCode(name: string, companyId: number): string {
  const clean = name.trim();
  const parenMatch = clean.match(/\(([^)]+)\)/);
  if (parenMatch?.[1]) {
    const tokens = parenMatch[1]
      .split(/[/,-]/)
      .map((part) => part.trim())
      .filter(Boolean);
    const chosen = tokens[tokens.length - 1];
    if (chosen && chosen.length <= 8) return chosen.toUpperCase();
  }

  const words = clean
    .replace(/[^0-9\p{L}\s]/gu, " ")
    .split(/\s+/)
    .filter((word) => word && !CODE_STOP_WORDS.has(word.toLocaleLowerCase("vi")));

  if (words.length >= 2) {
    return words
      .slice(0, 4)
      .map((word) => word[0]?.toUpperCase() ?? "")
      .join("");
  }

  if (words.length === 1) {
    return words[0].slice(0, 4).toUpperCase();
  }

  return `CT${companyId}`;
}

export function buildCompanyMap(
  companies: readonly StatisticalCompanyDto[],
): Map<number, StatisticalCompanyDto> {
  const map = new Map<number, StatisticalCompanyDto>();
  for (const company of companies) {
    if (Number.isFinite(company.id)) {
      map.set(company.id, company);
    }
  }
  return map;
}

export function resolveCompanyMeta(
  companyId: number,
  fallbackName: string | null | undefined,
  companyMap: ReadonlyMap<number, StatisticalCompanyDto>,
): ResolvedCompanyMeta {
  const dto = companyMap.get(companyId);
  const name =
    dto?.companyName?.trim() ||
    fallbackName?.trim() ||
    (Number.isFinite(companyId) ? `Công ty #${companyId}` : "Không xác định");

  const rawCode = (dto?.shortName || dto?.companyCode || "").trim().toUpperCase();
  const code = rawCode || deriveFallbackCode(name, companyId);
  const primaryCode = dto?.companyCode?.trim().toUpperCase() || code;
  const logo = STATS_COMPANY_LOGOS[code] ?? STATS_COMPANY_LOGOS[primaryCode];

  return { id: companyId, name, code, logo };
}

export function pickDefaultTypeId(
  types: readonly StatisticalEvaluationTypeDto[],
): string {
  if (!types.length) return "";
  const bmt = types.find(
    (item) =>
      item.code?.trim().toUpperCase() === "BMT" ||
      item.id === 1 ||
      item.name.normalize("NFC").toLocaleLowerCase("vi").includes("đánh giá năng lực"),
  );
  return String((bmt ?? types[0]).id);
}

function parsePeriodTimestamp(
  raw: string | null | undefined,
  endOfDay = false,
): number | null {
  if (!raw?.trim()) return null;
  const time = Date.parse(raw);
  if (!Number.isFinite(time)) return null;
  if (endOfDay && /T00:00:00(\.0+)?$/.test(raw.trim())) {
    return time + 86_399_999;
  }
  return time;
}

export function pickDefaultPeriodId(
  periods: readonly StatisticalPeriodDto[],
  now = Date.now(),
): string {
  if (!periods.length) return "";

  const active = periods.filter((period) => {
    const start = parsePeriodTimestamp(period.startDate);
    const end = parsePeriodTimestamp(period.endDate, true);
    if (start == null || end == null) return false;
    return start <= now && now <= end;
  });

  if (active.length) {
    const sorted = [...active].sort((a, b) => {
      const sa = parsePeriodTimestamp(a.startDate) ?? 0;
      const sb = parsePeriodTimestamp(b.startDate) ?? 0;
      return sb - sa || b.id - a.id;
    });
    return String(sorted[0].id);
  }

  const started = periods.filter((period) => {
    const start = parsePeriodTimestamp(period.startDate);
    return start != null && start <= now;
  });

  if (started.length) {
    const sorted = [...started].sort((a, b) => {
      const sa = parsePeriodTimestamp(a.startDate) ?? 0;
      const sb = parsePeriodTimestamp(b.startDate) ?? 0;
      return sb - sa || b.id - a.id;
    });
    return String(sorted[0].id);
  }

  return String(periods[0].id);
}

export function classifyStatusTone(status: string, statusOrder: number): StatusTone {
  const normalized = (status ?? "").normalize("NFC").trim().toLocaleLowerCase("vi");

  if (normalized) {
    if (/từ chối|reject/.test(normalized)) {
      return "rejected";
    }
    if (/nháp|draft/.test(normalized)) {
      return "draft";
    }
    if (/đang tổng hợp|đang duyệt|đang rà soát|chờ duyệt|reviewing/.test(normalized)) {
      return "reviewing";
    }
    if (/đã đánh giá xong|đã duyệt|hoàn tất|over/.test(normalized)) {
      return "done";
    }
  }

  if (statusOrder === 6) {
    return "rejected";
  }
  if (statusOrder === 1) {
    return "draft";
  }
  return "reviewing";
}

export function groupStatusStats(
  rows: readonly StatusStatRow[],
  companyMap: ReadonlyMap<number, StatisticalCompanyDto>,
): StatusGroupItem[] {
  const totalOverall = rows.reduce((sum, row) => sum + (Number(row.count) || 0), 0);

  const map = new Map<
    string,
    {
      key: string;
      label: string;
      statusOrder: number;
      tone: StatusTone;
      totalCount: number;
      byCompany: Map<number, { company: ResolvedCompanyMeta; count: number }>;
    }
  >();

  for (const row of rows) {
    const count = Number(row.count) || 0;
    const statusOrder = Number(row.statusOrder) || 0;
    const label = (row.status || "Không xác định").normalize("NFC").trim();
    const key = `${statusOrder}::${label.toLocaleLowerCase("vi")}`;
    const tone = classifyStatusTone(label, statusOrder);
    const company = resolveCompanyMeta(row.companyId, row.companyName, companyMap);

    let bucket = map.get(key);
    if (!bucket) {
      bucket = {
        key,
        label,
        statusOrder,
        tone,
        totalCount: 0,
        byCompany: new Map(),
      };
      map.set(key, bucket);
    }

    bucket.totalCount += count;
    const existingCompany = bucket.byCompany.get(company.id);
    if (existingCompany) {
      existingCompany.count += count;
    } else {
      bucket.byCompany.set(company.id, { company, count });
    }
  }

  return [...map.values()]
    .sort(
      (a, b) =>
        a.statusOrder - b.statusOrder || a.label.localeCompare(b.label, "vi"),
    )
    .map((group) => ({
      key: group.key,
      label: group.label,
      statusOrder: group.statusOrder,
      tone: group.tone,
      totalCount: group.totalCount,
      sharePct: totalOverall > 0 ? (group.totalCount / totalOverall) * 100 : 0,
      companies: [...group.byCompany.values()]
        .sort(
          (a, b) =>
            b.count - a.count || a.company.name.localeCompare(b.company.name, "vi"),
        )
        .map((item) => ({
          company: item.company,
          count: item.count,
          sharePct: group.totalCount > 0 ? (item.count / group.totalCount) * 100 : 0,
        })),
    }));
}

export function groupCompanyStatusStats(
  rows: readonly StatusStatRow[],
  companyMap: ReadonlyMap<number, StatisticalCompanyDto>,
): CompanyStatusAggregate[] {
  const byCompany = new Map<number, CompanyStatusAggregate>();

  for (const row of rows) {
    const count = Number(row.count) || 0;
    const statusOrder = Number(row.statusOrder) || 0;
    const label = (row.status || "Không xác định").normalize("NFC").trim();
    const key = `${statusOrder}::${label.toLocaleLowerCase("vi")}`;
    const tone = classifyStatusTone(label, statusOrder);
    const company = resolveCompanyMeta(row.companyId, row.companyName, companyMap);

    let agg = byCompany.get(company.id);
    if (!agg) {
      agg = {
        company,
        total: 0,
        byTone: { done: 0, reviewing: 0, draft: 0, rejected: 0 },
        statuses: [],
      };
      byCompany.set(company.id, agg);
    }

    agg.total += count;
    agg.byTone[tone] += count;

    const existingStatus = agg.statuses.find((item) => item.key === key);
    if (existingStatus) {
      existingStatus.count += count;
    } else {
      agg.statuses.push({ key, label, tone, statusOrder, count });
    }
  }

  return [...byCompany.values()]
    .map((agg) => ({
      ...agg,
      statuses: [...agg.statuses].sort(
        (a, b) =>
          a.statusOrder - b.statusOrder || a.label.localeCompare(b.label, "vi"),
      ),
    }))
    .sort(
      (a, b) => b.total - a.total || a.company.name.localeCompare(b.company.name, "vi"),
    );
}

export function limitCompanyStatusAggregates(
  items: readonly CompanyStatusAggregate[],
  limit = 8,
): CompanyStatusAggregate[] {
  if (items.length <= limit) return [...items];

  const top = items.slice(0, limit);
  const rest = items.slice(limit);
  const byTone: Record<StatusTone, number> = {
    done: 0,
    reviewing: 0,
    draft: 0,
    rejected: 0,
  };
  let total = 0;

  for (const item of rest) {
    total += item.total;
    for (const tone of STATUS_TONE_ORDER) {
      byTone[tone] += item.byTone[tone];
    }
  }

  const othersStatuses = STATUS_TONE_ORDER.filter((tone) => byTone[tone] > 0).map(
    (tone, idx) => ({
      key: `others::${tone}`,
      label: STATUS_TONE_META[tone].label,
      tone,
      statusOrder: idx + 1,
      count: byTone[tone],
    }),
  );

  return [
    ...top,
    {
      company: {
        id: -1,
        name: `Các công ty khác (${rest.length} công ty)`,
        code: `+${rest.length}`,
      },
      total,
      byTone,
      statuses: othersStatuses,
      isAggregate: true,
      aggregatedCount: rest.length,
    },
  ];
}

function buildCompanyBreakdownFromMap(
  byCompany: Map<number, { company: ResolvedCompanyMeta; count: number }>,
  denominator: number,
): CompanyBreakdownItem[] {
  return [...byCompany.values()]
    .sort(
      (a, b) =>
        b.count - a.count || a.company.name.localeCompare(b.company.name, "vi"),
    )
    .map((item) => ({
      company: item.company,
      count: item.count,
      sharePct: denominator > 0 ? (item.count / denominator) * 100 : 0,
    }));
}

export function computeScoreRankStats(
  rows: readonly ScoreRankStatRow[],
  companyMap: ReadonlyMap<number, StatisticalCompanyDto>,
): ScoreRankSummary {
  let unrankedCount = 0;
  let overallTotal = 0;
  let rankedTotal = 0;
  const unrankedByCompany = new Map<
    number,
    { company: ResolvedCompanyMeta; count: number }
  >();

  const rankBuckets = new Map<
    string,
    {
      count: number;
      byCompany: Map<number, { company: ResolvedCompanyMeta; count: number }>;
    }
  >();

  for (const core of CORE_SCORE_TIERS) {
    rankBuckets.set(core.rank, { count: 0, byCompany: new Map() });
  }

  for (const row of rows) {
    const count = Number(row.count) || 0;
    const rawRank = (row.rank ?? "").trim();
    const company = resolveCompanyMeta(row.companyId, row.companyName, companyMap);
    overallTotal += count;

    if (!rawRank) {
      unrankedCount += count;
      const existing = unrankedByCompany.get(company.id);
      if (existing) existing.count += count;
      else unrankedByCompany.set(company.id, { company, count });
      continue;
    }

    rankedTotal += count;
    let bucket = rankBuckets.get(rawRank);
    if (!bucket) {
      bucket = { count: 0, byCompany: new Map() };
      rankBuckets.set(rawRank, bucket);
    }
    bucket.count += count;
    const existing = bucket.byCompany.get(company.id);
    if (existing) existing.count += count;
    else bucket.byCompany.set(company.id, { company, count });
  }

  const coreDefMap = new Map(CORE_SCORE_TIERS.map((item) => [item.rank, item]));

  const sortedRanks = [...rankBuckets.keys()].sort((a, b) => {
    const na = Number.parseFloat(a);
    const nb = Number.parseFloat(b);
    if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
    return a.localeCompare(b);
  });

  const tiers: ScoreRankGroupItem[] = sortedRanks
    .filter((rankKey) => {
      const bucket = rankBuckets.get(rankKey);
      return coreDefMap.has(rankKey) || (bucket?.count ?? 0) > 0;
    })
    .map((rankKey) => {
      const bucket = rankBuckets.get(rankKey)!;
      const def = coreDefMap.get(rankKey);
      return {
        rank: rankKey,
        label: def?.label ?? rankKey,
        description: def?.description ?? `Mức ${rankKey}`,
        tone: def?.tone ?? "other",
        count: bucket.count,
        sharePct: rankedTotal > 0 ? (bucket.count / rankedTotal) * 100 : 0,
        shareOfOverallPct: overallTotal > 0 ? (bucket.count / overallTotal) * 100 : 0,
        companies: buildCompanyBreakdownFromMap(bucket.byCompany, bucket.count),
      };
    });

  return {
    tiers,
    rankedTotal,
    overallTotal,
    unrankedCount,
    unrankedSharePct: overallTotal > 0 ? (unrankedCount / overallTotal) * 100 : 0,
    unrankedCompanies: buildCompanyBreakdownFromMap(unrankedByCompany, unrankedCount),
  };
}

export function groupCompanyScoreStats(
  rows: readonly ScoreRankStatRow[],
  companyMap: ReadonlyMap<number, StatisticalCompanyDto>,
): CompanyScoreAggregate[] {
  const byCompany = new Map<number, CompanyScoreAggregate>();

  for (const row of rows) {
    const count = Number(row.count) || 0;
    const rawRank = (row.rank ?? "").trim();
    const company = resolveCompanyMeta(row.companyId, row.companyName, companyMap);

    let agg = byCompany.get(company.id);
    if (!agg) {
      agg = {
        company,
        total: 0,
        rankedTotal: 0,
        byRank: { "1.0": 0, "0.9": 0, "0.8": 0, "0.3": 0, other: 0, unranked: 0 },
      };
      byCompany.set(company.id, agg);
    }

    agg.total += count;
    if (!rawRank) {
      agg.byRank.unranked += count;
    } else {
      agg.rankedTotal += count;
      if (rawRank === "1.0" || rawRank === "0.9" || rawRank === "0.8" || rawRank === "0.3") {
        agg.byRank[rawRank] += count;
      } else {
        agg.byRank.other += count;
      }
    }
  }

  return [...byCompany.values()].sort(
    (a, b) => b.total - a.total || a.company.name.localeCompare(b.company.name, "vi"),
  );
}

export function limitCompanyScoreAggregates(
  items: readonly CompanyScoreAggregate[],
  limit = 8,
): CompanyScoreAggregate[] {
  if (items.length <= limit) return [...items];

  const top = items.slice(0, limit);
  const rest = items.slice(limit);
  const byRank: Record<ScoreBucketKey, number> = {
    "1.0": 0,
    "0.9": 0,
    "0.8": 0,
    "0.3": 0,
    other: 0,
    unranked: 0,
  };
  let total = 0;
  let rankedTotal = 0;

  for (const item of rest) {
    total += item.total;
    rankedTotal += item.rankedTotal;
    for (const key of ["1.0", "0.9", "0.8", "0.3", "other", "unranked"] as const) {
      byRank[key] += item.byRank[key];
    }
  }

  return [
    ...top,
    {
      company: {
        id: -1,
        name: `Các công ty khác (${rest.length} công ty)`,
        code: `+${rest.length}`,
      },
      total,
      rankedTotal,
      byRank,
      isAggregate: true,
      aggregatedCount: rest.length,
    },
  ];
}

export function computeKpiSummary(
  statusRows: readonly StatusStatRow[],
  scoreRows: readonly ScoreRankStatRow[],
  allCompaniesCount: number,
  selectedCompanyCount: number,
): KpiSummaryMetrics {
  const statusTotal = statusRows.reduce((sum, row) => sum + (Number(row.count) || 0), 0);
  const scoreTotal = scoreRows.reduce((sum, row) => sum + (Number(row.count) || 0), 0);
  const totalReviews = statusTotal || scoreTotal;

  const activeCompanyIds = new Set<number>();
  let completedCount = 0;
  let rejectedCount = 0;

  for (const row of statusRows) {
    const count = Number(row.count) || 0;
    if (count > 0 && Number.isFinite(row.companyId)) {
      activeCompanyIds.add(row.companyId);
    }
    const tone = classifyStatusTone(row.status, Number(row.statusOrder) || 0);
    if (tone === "done") completedCount += count;
    if (tone === "rejected") rejectedCount += count;
  }

  let rankedTotal = 0;
  let rank10Count = 0;
  let unrankedCount = 0;

  for (const row of scoreRows) {
    const count = Number(row.count) || 0;
    if (count > 0 && Number.isFinite(row.companyId)) {
      activeCompanyIds.add(row.companyId);
    }
    const rank = (row.rank ?? "").trim();
    if (!rank) {
      unrankedCount += count;
    } else {
      rankedTotal += count;
      if (rank === "1.0") rank10Count += count;
    }
  }

  return {
    totalReviews,
    statusTotal,
    scoreTotal,
    activeCompanyCount: activeCompanyIds.size,
    scopeCompanyCount:
      selectedCompanyCount > 0 ? selectedCompanyCount : allCompaniesCount,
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
  rows: readonly TopEmployeeStatRow[],
  companyMap: ReadonlyMap<number, StatisticalCompanyDto>,
): RankedTopEmployee[] {
  const sorted = [...rows]
    .map((row, index) => ({ row, index, score: Number(row.totalScore) || 0 }))
    .sort((a, b) => b.score - a.score || a.index - b.index);

  const ranks: number[] = [];
  const rankCounts = new Map<number, number>();
  let prevScore: number | null = null;
  let currentRank = 1;

  sorted.forEach((entry, idx) => {
    if (idx === 0) {
      currentRank = 1;
    } else if (entry.score !== prevScore) {
      currentRank = idx + 1;
    }
    prevScore = entry.score;
    ranks.push(currentRank);
    rankCounts.set(currentRank, (rankCounts.get(currentRank) ?? 0) + 1);
  });

  return sorted.map((entry, idx) => {
    const rank = ranks[idx];
    const isTied = (rankCounts.get(rank) ?? 0) > 1;
    const { row, score } = entry;
    const fallbackCompanyName = row.companyName ?? row.comanyName;
    const company = resolveCompanyMeta(row.companyId, fallbackCompanyName, companyMap);
    const fullName = row.fullName?.trim() || "—";

    return {
      key: `${row.userId || idx}-${row.companyId}-${idx}`,
      userId: row.userId,
      fullName,
      systemCode: row.systemCode?.trim() || "—",
      totalScore: score,
      rank,
      isTied,
      rankLabel: `${isTied ? "=" : "#"}${rank}`,
      initials: employeeInitials(fullName),
      company,
    };
  });
}

export function formatPercent(value: number, digits = 1): string {
  if (!Number.isFinite(value) || value <= 0) return "0%";
  const rounded = Number(value.toFixed(digits));
  return `${rounded}%`;
}

export function formatScoreValue(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  if (Number.isInteger(value)) return String(value);
  return String(Number(value.toFixed(2)));
}

export function formatScoreFixed(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return value.toFixed(2);
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLocaleLowerCase("vi")
    .trim();
}

export const CHART_COMPANY_COLORS = [
  "#2563eb",
  "#06b6d4",
  "#10b981",
  "#ec4899",
  "#f59e0b",
  "#8b5cf6",
  "#14b8a6",
  "#f97316",
] as const;

export const OTHERS_SERIES_COLOR = "#94a3b8";

export interface ChartCompanySeries {
  key: string;
  company: ResolvedCompanyMeta;
  color: string;
  total: number;
  isAggregate?: boolean;
}

export interface StatusChartCategory {
  key: string;
  label: string;
  shortLabel: string;
  statusOrder: number;
  tone: StatusTone;
  total: number;
  sharePct: number;
  values: Record<string, number>;
}

export interface ScoreChartCategory {
  key: string;
  label: string;
  subLabel: string;
  isUnranked: boolean;
  total: number;
  shareOfOverallPct: number;
  shareOfRankedPct: number | null;
  values: Record<string, number>;
}

export function buildChartCompanySeries(
  statusRows: readonly StatusStatRow[],
  scoreRows: readonly ScoreRankStatRow[],
  companyMap: ReadonlyMap<number, StatisticalCompanyDto>,
  maxVisible = 6,
): ChartCompanySeries[] {
  const byCompany = new Map<
    number,
    { company: ResolvedCompanyMeta; statusTotal: number; scoreTotal: number }
  >();

  for (const row of statusRows) {
    const count = Number(row.count) || 0;
    const company = resolveCompanyMeta(row.companyId, row.companyName, companyMap);
    const existing = byCompany.get(company.id);
    if (existing) {
      existing.statusTotal += count;
    } else {
      byCompany.set(company.id, { company, statusTotal: count, scoreTotal: 0 });
    }
  }

  for (const row of scoreRows) {
    const count = Number(row.count) || 0;
    const company = resolveCompanyMeta(row.companyId, row.companyName, companyMap);
    const existing = byCompany.get(company.id);
    if (existing) {
      existing.scoreTotal += count;
    } else {
      byCompany.set(company.id, { company, statusTotal: 0, scoreTotal: count });
    }
  }

  const ranked = [...byCompany.values()]
    .map((item) => ({
      company: item.company,
      total: item.statusTotal > 0 ? item.statusTotal : item.scoreTotal,
    }))
    .sort(
      (a, b) => b.total - a.total || a.company.name.localeCompare(b.company.name, "vi"),
    );

  const visible: ChartCompanySeries[] = ranked.slice(0, maxVisible).map((item, idx) => ({
    key: String(item.company.id),
    company: item.company,
    color: CHART_COMPANY_COLORS[idx % CHART_COMPANY_COLORS.length],
    total: item.total,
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
  sharedSeries: readonly ChartCompanySeries[],
  rows: readonly { companyId: number; count: number }[],
): ChartCompanySeries[] {
  const countByCompany = new Map<number, number>();
  for (const row of rows) {
    const count = Number(row.count) || 0;
    if (count <= 0) continue;
    countByCompany.set(row.companyId, (countByCompany.get(row.companyId) ?? 0) + count);
  }

  const visibleIds = new Set(
    sharedSeries.filter((s) => !s.isAggregate).map((s) => s.company.id),
  );

  return sharedSeries
    .map((s) => {
      if (s.isAggregate) {
        let restTotal = 0;
        for (const [companyId, count] of countByCompany) {
          if (!visibleIds.has(companyId)) restTotal += count;
        }
        return { ...s, total: restTotal };
      }
      return { ...s, total: countByCompany.get(s.company.id) ?? 0 };
    })
    .filter((s) => s.total > 0);
}

export function computeNiceYAxis(
  maxValue: number,
  tickCount = 6,
): { max: number; ticks: number[] } {
  const safeMax = Number.isFinite(maxValue) ? maxValue : 0;
  if (safeMax <= 0) {
    return { max: 5, ticks: [0, 1, 2, 3, 4, 5] };
  }

  const rawStep = safeMax / Math.max(tickCount, 1);
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const residual = rawStep / magnitude;

  let mult = 10;
  if (residual <= 1) mult = 1;
  else if (residual <= 2) mult = 2;
  else if (residual <= 5) mult = 5;

  const step = Math.max(1, Math.round(mult * magnitude));
  const niceMax = Math.max(step, Math.ceil(safeMax / step) * step);
  const ticks: number[] = [];
  for (let v = 0; v <= niceMax; v += step) {
    ticks.push(v);
  }
  return { max: niceMax, ticks };
}

export function shortenStatusAxisLabel(label: string): string {
  const clean = label.normalize("NFC").trim();
  const lower = clean.toLocaleLowerCase("vi");

  if (lower.includes("quản lý trực tiếp đang duyệt") && lower.includes("hr đang duyệt")) {
    return "QLTT & HR duyệt";
  }
  if (lower === "quản lý trực tiếp đang duyệt") return "QLTT đang duyệt";
  if (lower === "quản lý cấp cao đang duyệt") return "QLCC đang duyệt";
  if (lower === "quản lý đang duyệt") return "QL đang duyệt";
  if (lower === "đã đánh giá xong") return "Đánh giá xong";
  if (lower === "hr đang rà soát hợp đồng") return "HR rà soát HĐ";
  return clean;
}

export function splitSvgAxisLines(text: string, maxCharsPerLine = 14): string[] {
  const clean = text.trim();
  if (!clean) return [""];
  if (clean.length <= maxCharsPerLine) return [clean];

  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    if (!current) {
      current = word;
      continue;
    }
    if (`${current} ${word}`.length <= maxCharsPerLine) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === 1 && current.length > maxCharsPerLine) {
        break;
      }
    }
  }

  if (current) lines.push(current);

  if (lines.length > 2) {
    const merged = lines.slice(1).join(" ");
    const trimmedSecond =
      merged.length > maxCharsPerLine + 2
        ? `${merged.slice(0, maxCharsPerLine).trimEnd()}…`
        : merged;
    return [lines[0], trimmedSecond];
  }

  return lines;
}

export function buildStatusChartData(
  rows: readonly StatusStatRow[],
  series: readonly ChartCompanySeries[],
  companyMap: ReadonlyMap<number, StatisticalCompanyDto>,
): StatusChartCategory[] {
  const visibleKeys = new Set(series.map((item) => item.key));
  const hasOthers = visibleKeys.has("others");
  const totalOverall = rows.reduce((sum, row) => sum + (Number(row.count) || 0), 0);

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

  for (const row of rows) {
    const count = Number(row.count) || 0;
    const statusOrder = Number(row.statusOrder) || 0;
    const company = resolveCompanyMeta(row.companyId, row.companyName, companyMap);
    const label = (row.status || "Không xác định").normalize("NFC").trim();
    const key = `${statusOrder}::${label.toLocaleLowerCase("vi")}`;
    const tone = classifyStatusTone(label, statusOrder);

    let category = map.get(key);
    if (!category) {
      const initialValues: Record<string, number> = {};
      for (const s of series) initialValues[s.key] = 0;
      category = {
        key,
        label,
        statusOrder,
        tone,
        total: 0,
        values: initialValues,
      };
      map.set(key, category);
    }

    category.total += count;
    const companyKey = String(company.id);
    if (visibleKeys.has(companyKey)) {
      category.values[companyKey] = (category.values[companyKey] ?? 0) + count;
    } else if (hasOthers) {
      category.values.others = (category.values.others ?? 0) + count;
    }
  }

  return [...map.values()]
    .sort(
      (a, b) =>
        a.statusOrder - b.statusOrder || a.label.localeCompare(b.label, "vi"),
    )
    .map((item) => ({
      ...item,
      shortLabel: shortenStatusAxisLabel(item.label),
      sharePct: totalOverall > 0 ? (item.total / totalOverall) * 100 : 0,
    }));
}

export function buildScoreChartData(
  rows: readonly ScoreRankStatRow[],
  series: readonly ChartCompanySeries[],
  companyMap: ReadonlyMap<number, StatisticalCompanyDto>,
): ScoreChartCategory[] {
  const visibleKeys = new Set(series.map((item) => item.key));
  const hasOthers = visibleKeys.has("others");

  const makeEmptyValues = () => {
    const values: Record<string, number> = {};
    for (const s of series) values[s.key] = 0;
    return values;
  };

  let overallTotal = 0;
  let rankedTotal = 0;
  let unrankedTotal = 0;
  const unrankedValues = makeEmptyValues();

  const bucketMap = new Map<
    string,
    { label: string; subLabel: string; total: number; values: Record<string, number> }
  >();

  const shortSubLabels: Record<string, string> = {
    "0.3": "Chưa đạt",
    "0.8": "Đạt",
    "0.9": "Khá",
    "1.0": "Xuất sắc",
  };

  for (const tier of CORE_SCORE_TIERS) {
    bucketMap.set(tier.rank, {
      label: tier.label,
      subLabel: shortSubLabels[tier.rank] ?? tier.description,
      total: 0,
      values: makeEmptyValues(),
    });
  }

  for (const row of rows) {
    const count = Number(row.count) || 0;
    const rawRank = (row.rank ?? "").trim();
    const company = resolveCompanyMeta(row.companyId, row.companyName, companyMap);
    const companyKey = String(company.id);
    const targetKey = visibleKeys.has(companyKey)
      ? companyKey
      : hasOthers
        ? "others"
        : null;

    overallTotal += count;

    if (!rawRank) {
      unrankedTotal += count;
      if (targetKey) {
        unrankedValues[targetKey] = (unrankedValues[targetKey] ?? 0) + count;
      }
      continue;
    }

    rankedTotal += count;
    let bucket = bucketMap.get(rawRank);
    if (!bucket) {
      bucket = {
        label: rawRank,
        subLabel: `Mức ${rawRank}`,
        total: 0,
        values: makeEmptyValues(),
      };
      bucketMap.set(rawRank, bucket);
    }

    bucket.total += count;
    if (targetKey) {
      bucket.values[targetKey] = (bucket.values[targetKey] ?? 0) + count;
    }
  }

  const coreSet = new Set(CORE_SCORE_TIERS.map((t) => t.rank));
  const sortedRanks = [...bucketMap.keys()]
    .filter((key) => coreSet.has(key) || (bucketMap.get(key)?.total ?? 0) > 0)
    .sort((a, b) => {
      const na = Number.parseFloat(a);
      const nb = Number.parseFloat(b);
      if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
      return a.localeCompare(b);
    });

  const categories: ScoreChartCategory[] = [];

  if (unrankedTotal > 0) {
    categories.push({
      key: "unranked",
      label: "Chưa chấm",
      subLabel: "Chưa có điểm",
      isUnranked: true,
      total: unrankedTotal,
      shareOfOverallPct:
        overallTotal > 0 ? (unrankedTotal / overallTotal) * 100 : 0,
      shareOfRankedPct: null,
      values: unrankedValues,
    });
  }

  for (const rank of sortedRanks) {
    const bucket = bucketMap.get(rank)!;
    categories.push({
      key: rank,
      label: bucket.label,
      subLabel: bucket.subLabel,
      isUnranked: false,
      total: bucket.total,
      shareOfOverallPct:
        overallTotal > 0 ? (bucket.total / overallTotal) * 100 : 0,
      shareOfRankedPct: rankedTotal > 0 ? (bucket.total / rankedTotal) * 100 : 0,
      values: bucket.values,
    });
  }

  return categories;
}

export function buildSparklinePath(
  points: readonly number[],
  width = 86,
  height = 28,
): { linePath: string; areaPath: string } {
  const clean = points.filter((n) => Number.isFinite(n));
  const padTop = 3;
  const padBottom = 4;
  const usableH = Math.max(4, height - padTop - padBottom);

  if (clean.length < 2) {
    const midY = (padTop + usableH * 0.55).toFixed(1);
    const linePath = `M 0 ${midY} C ${(width * 0.35).toFixed(1)} ${midY}, ${(width * 0.65).toFixed(1)} ${midY}, ${width} ${midY}`;
    const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;
    return { linePath, areaPath };
  }

  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const span = max - min;

  const coords = clean.map((val, idx) => {
    const x = (idx / (clean.length - 1)) * width;
    const norm = span > 0 ? (val - min) / span : 0.45;
    const y = padTop + usableH * (1 - norm);
    return { x, y };
  });

  let linePath = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 1; i < coords.length; i += 1) {
    const prev = coords[i - 1];
    const curr = coords[i];
    const ctrlX = ((prev.x + curr.x) / 2).toFixed(1);
    linePath += ` C ${ctrlX} ${prev.y.toFixed(1)}, ${ctrlX} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }

  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;
  return { linePath, areaPath };
}

export interface LeaderboardCompanyShare {
  company: ResolvedCompanyMeta;
  count: number;
  sharePct: number;
  color: string;
  bestRank: number;
}

export interface LeaderboardAnalytics {
  topScore: number;
  minScore: number;
  avgScore: number;
  spread: number;
  showDotPlot: boolean;
  axisMin: number;
  axisMax: number;
  avgPosPct: number;
  companyShares: LeaderboardCompanyShare[];
}

export function computeLeaderboardAnalytics(
  employees: readonly RankedTopEmployee[],
  companyColorMap: ReadonlyMap<number, string>,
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
  let totalSum = 0;

  const byCompany = new Map<
    number,
    { company: ResolvedCompanyMeta; count: number; bestRank: number }
  >();

  for (const person of employees) {
    const score = Number.isFinite(person.totalScore) ? person.totalScore : 0;
    if (score > topScore) topScore = score;
    if (score < minScore) minScore = score;
    totalSum += score;

    const existing = byCompany.get(person.company.id);
    if (existing) {
      existing.count += 1;
      if (person.rank < existing.bestRank) existing.bestRank = person.rank;
    } else {
      byCompany.set(person.company.id, {
        company: person.company,
        count: 1,
        bestRank: person.rank,
      });
    }
  }

  const avgScore = totalSum / employees.length;
  const spread = Math.max(0, topScore - minScore);
  const showDotPlot = employees.length >= 2 && spread > 0.001;

  let axisMin = 0;
  let axisMax = 100;

  if (showDotPlot) {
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
    if (axisMax <= axisMin) {
      axisMax = axisMin + 1;
    }
  }

  const avgPosPct = showDotPlot
    ? Math.max(0, Math.min(100, ((avgScore - axisMin) / (axisMax - axisMin)) * 100))
    : 0;

  const usedColors = new Set(companyColorMap.values());
  let fallbackColorIdx = 0;
  const pickFallbackColor = () => {
    const unused = CHART_COMPANY_COLORS.find((c) => !usedColors.has(c));
    if (unused) {
      usedColors.add(unused);
      return unused;
    }
    const next = CHART_COMPANY_COLORS[fallbackColorIdx % CHART_COMPANY_COLORS.length];
    fallbackColorIdx += 1;
    return next;
  };

  const companyShares: LeaderboardCompanyShare[] = [...byCompany.values()]
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.bestRank - b.bestRank ||
        a.company.name.localeCompare(b.company.name, "vi"),
    )
    .map((entry) => ({
      company: entry.company,
      count: entry.count,
      sharePct: (entry.count / employees.length) * 100,
      color: companyColorMap.get(entry.company.id) ?? pickFallbackColor(),
      bestRank: entry.bestRank,
    }));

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

export function hashAvatarTone(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % 6;
}

export function formatAxisTick(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(1)));
}

export function formatDeltaScore(score: number, topScore: number): string {
  const diff = topScore - score;
  if (!Number.isFinite(diff) || Math.abs(diff) < 0.005) return "Đỉnh";
  return `−${diff.toFixed(2)}`;
}

export interface CompanyDetailBadge {
  label: string;
  count: number;
  color?: string;
}

export interface CompanyDetailRow {
  company: ResolvedCompanyMeta;
  color: string;
  count: number;
  sharePct: number;
  hasData: boolean;
  breakdown: CompanyDetailBadge[];
}

function seedCompanyDetailBuckets<TExtra>(
  scopedCompanies: readonly StatisticalCompanyDto[],
  companyMap: ReadonlyMap<number, StatisticalCompanyDto>,
  companyColorMap: ReadonlyMap<number, string>,
  makeExtra: () => TExtra,
) {
  const buckets = new Map<
    number,
    {
      company: ResolvedCompanyMeta;
      color: string;
      count: number;
      extra: TExtra;
    }
  >();

  const ensureCompany = (companyId: number, fallbackName?: string | null) => {
    let entry = buckets.get(companyId);
    if (!entry) {
      const company = resolveCompanyMeta(companyId, fallbackName, companyMap);
      entry = {
        company,
        color: companyColorMap.get(companyId) ?? OTHERS_SERIES_COLOR,
        count: 0,
        extra: makeExtra(),
      };
      buckets.set(companyId, entry);
    }
    return entry;
  };

  for (const c of scopedCompanies) {
    if (Number.isFinite(c.id)) {
      ensureCompany(c.id, c.companyName);
    }
  }

  return { buckets, ensureCompany };
}

export function buildFullStatusCompanyDetails(
  rows: readonly StatusStatRow[],
  scopedCompanies: readonly StatisticalCompanyDto[],
  companyMap: ReadonlyMap<number, StatisticalCompanyDto>,
  categoryKey: string | null,
  companyColorMap: ReadonlyMap<number, string>,
): CompanyDetailRow[] {
  const { buckets, ensureCompany } = seedCompanyDetailBuckets(
    scopedCompanies,
    companyMap,
    companyColorMap,
    () =>
      new Map<
        string,
        { label: string; statusOrder: number; tone: StatusTone; count: number }
      >(),
  );

  let categoryTotal = 0;

  for (const row of rows) {
    const count = Number(row.count) || 0;
    const statusOrder = Number(row.statusOrder) || 0;
    const label = (row.status || "Không xác định").normalize("NFC").trim();
    const rowKey = `${statusOrder}::${label.toLocaleLowerCase("vi")}`;
    if (categoryKey !== null && rowKey !== categoryKey) continue;

    const entry = ensureCompany(row.companyId, row.companyName);
    entry.count += count;
    categoryTotal += count;

    if (categoryKey === null && count > 0) {
      const existing = entry.extra.get(rowKey);
      if (existing) {
        existing.count += count;
      } else {
        entry.extra.set(rowKey, {
          label: shortenStatusAxisLabel(label),
          statusOrder,
          tone: classifyStatusTone(label, statusOrder),
          count,
        });
      }
    }
  }

  const toneBadgeColors: Record<StatusTone, string> = {
    done: "#10b981",
    reviewing: "#2563eb",
    draft: "#64748b",
    rejected: "#e11d48",
  };

  return [...buckets.values()]
    .sort(
      (a, b) =>
        b.count - a.count || a.company.name.localeCompare(b.company.name, "vi"),
    )
    .map((entry) => ({
      company: entry.company,
      color: entry.color,
      count: entry.count,
      sharePct: categoryTotal > 0 ? (entry.count / categoryTotal) * 100 : 0,
      hasData: entry.count > 0,
      breakdown:
        categoryKey === null
          ? [...entry.extra.values()]
              .sort(
                (a, b) =>
                  a.statusOrder - b.statusOrder || a.label.localeCompare(b.label, "vi"),
              )
              .map((item) => ({
                label: item.label,
                count: item.count,
                color: toneBadgeColors[item.tone],
              }))
          : [],
    }));
}

export function buildFullScoreCompanyDetails(
  rows: readonly ScoreRankStatRow[],
  scopedCompanies: readonly StatisticalCompanyDto[],
  companyMap: ReadonlyMap<number, StatisticalCompanyDto>,
  categoryKey: string | null,
  companyColorMap: ReadonlyMap<number, string>,
): CompanyDetailRow[] {
  const { buckets, ensureCompany } = seedCompanyDetailBuckets(
    scopedCompanies,
    companyMap,
    companyColorMap,
    () => new Map<string, number>(),
  );

  let categoryTotal = 0;

  for (const row of rows) {
    const count = Number(row.count) || 0;
    const rawRank = (row.rank ?? "").trim();
    const bucketKey = rawRank || "unranked";
    if (categoryKey !== null && bucketKey !== categoryKey) continue;

    const entry = ensureCompany(row.companyId, row.companyName);
    entry.count += count;
    categoryTotal += count;

    if (categoryKey === null && count > 0) {
      entry.extra.set(bucketKey, (entry.extra.get(bucketKey) ?? 0) + count);
    }
  }

  const orderedRanks: ReadonlyArray<{
    key: string;
    label: string;
    color: string;
  }> = [
    { key: "1.0", label: "Mức 1.0", color: "#059669" },
    { key: "0.9", label: "Mức 0.9", color: "#2563eb" },
    { key: "0.8", label: "Mức 0.8", color: "#d97706" },
    { key: "0.3", label: "Mức 0.3", color: "#e11d48" },
    { key: "unranked", label: "Chưa chấm", color: "#94a3b8" },
  ];
  const knownKeys = new Set(orderedRanks.map((item) => item.key));

  return [...buckets.values()]
    .sort(
      (a, b) =>
        b.count - a.count || a.company.name.localeCompare(b.company.name, "vi"),
    )
    .map((entry) => {
      const breakdown: CompanyDetailBadge[] = [];
      if (categoryKey === null) {
        for (const item of orderedRanks) {
          const val = entry.extra.get(item.key) ?? 0;
          if (val > 0) {
            breakdown.push({ label: item.label, count: val, color: item.color });
          }
        }
        for (const [extraKey, val] of entry.extra.entries()) {
          if (!knownKeys.has(extraKey) && val > 0) {
            breakdown.push({ label: `Mức ${extraKey}`, count: val, color: "#7c3aed" });
          }
        }
      }
      return {
        company: entry.company,
        color: entry.color,
        count: entry.count,
        sharePct: categoryTotal > 0 ? (entry.count / categoryTotal) * 100 : 0,
        hasData: entry.count > 0,
        breakdown,
      };
    });
}

export type DetailPresenceFilter = "all" | "active" | "zero";

export function filterCompanyDetailRows(
  rows: readonly CompanyDetailRow[],
  presence: DetailPresenceFilter,
  query: string,
): {
  visibleRows: CompanyDetailRow[];
  allCount: number;
  activeCount: number;
  zeroCount: number;
} {
  const cleanQuery = normalizeSearchText(query);
  const queryMatched = cleanQuery
    ? rows.filter((row) =>
        normalizeSearchText(`${row.company.code} ${row.company.name}`).includes(
          cleanQuery,
        ),
      )
    : rows;

  let activeCount = 0;
  let zeroCount = 0;
  for (const row of queryMatched) {
    if (row.hasData) activeCount += 1;
    else zeroCount += 1;
  }

  const visibleRows =
    presence === "active"
      ? queryMatched.filter((row) => row.hasData)
      : presence === "zero"
        ? queryMatched.filter((row) => !row.hasData)
        : [...queryMatched];

  return {
    visibleRows,
    allCount: queryMatched.length,
    activeCount,
    zeroCount,
  };
}
