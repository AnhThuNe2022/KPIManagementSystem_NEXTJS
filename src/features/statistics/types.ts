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
  /** Preserves upstream .NET property typo `comanyName`. */
  comanyName?: string | null;
  companyId: number;
}

export type StatusTone = "draft" | "reviewing" | "done" | "rejected";
export type ScoreRankTone = "low" | "average" | "good" | "excellent" | "other";
export type DetailPresenceFilter = "all" | "active" | "zero";

export interface ScoreTierDefinition {
  rank: string;
  label: string;
  shortLabel: string;
  description: string;
  tone: ScoreRankTone;
}

export interface ResolvedCompanyMeta {
  id: number;
  name: string;
  code: string;
  logo?: string;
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
  /** Precomputed normalized string for O(1) client search filtering. */
  searchText: string;
}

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
