import type { SearchableSelectOption } from "@/components/ui/SearchableSelect";

export enum PeriodType {
  None = 0,
  Month = 1,
  Year = 2,
  Quarter = 3,
  HaftYear = 4,
  Unknown = 5,
}

export interface PeriodSupportDto {
  hasMonth: boolean;
  hasQuarter: boolean;
  hasYear: boolean;
  hasHalfYear: boolean;
}

export interface KpiReportFilterPayload {
  Keyword: string | null;
  EvaluationTypeId: number | null;
  periodType: PeriodType | null;
  periods: PeriodSupportDto | null;
  CompanyId: number | null;
  DepartmentId: number | null;
  JobPositionId: number | null;
  FromMonth: number | null;
  ToMonth: number | null;
  FromQuarter: number | null;
  ToQuarter: number | null;
  FromYear: number | null;
  ToYear: number | null;
  FromHalfYear: number | null;
  ToHalfYear: number | null;
}

export interface KpiReportRequest extends KpiReportFilterPayload {
  IsExportAll: boolean;
  Page: number;
  PageSize: number;
}

export interface KpiReportItemDto {
  userId: string;
  fullName: string;
  systemsCode: string | null;
  companyName: string | null;
  departmentName: string | null;
  jobPositionName: string[];
  evaluationCount: number;
  scoreAvg: number;
  evaluationTypeNames: string[];
  companyId: number | null;
}

export interface KpiReportResponse {
  total: number;
  page: number;
  pageSize: number;
  items: KpiReportItemDto[];
}

export interface KpiReportDetail {
  periods: string[];
  scores: number[];
  avg: number;
}

export interface KpiReportExportPayload {
  SummaryData: KpiReportItemDto[];
  Filter: KpiReportRequest;
}

export interface KpiReportFilters {
  evaluationTypeId: string;
  periodType: string;
  fromValue: string;
  toValue: string;
  keyword: string;
  companyId: string;
  departmentId: string;
  jobPositionId: string;
}

export interface ParsedPeriodValue {
  month: number | null;
  quarter: number | null;
  halfYear: number | null;
  year: number | null;
}

export const EMPTY_REPORT_FILTERS: KpiReportFilters = {
  evaluationTypeId: "",
  periodType: "",
  fromValue: "",
  toValue: "",
  keyword: "",
  companyId: "",
  departmentId: "",
  jobPositionId: "",
};

export const PERIOD_TYPE_LABELS: Record<PeriodType, string> = {
  [PeriodType.None]: "Không định kỳ",
  [PeriodType.Month]: "Tháng",
  [PeriodType.Year]: "Năm",
  [PeriodType.Quarter]: "Quý",
  [PeriodType.HaftYear]: "6 tháng",
  [PeriodType.Unknown]: "Khác",
};

export function parseSinglePeriodValue(
  value: string | null | undefined,
  mode: PeriodType | null,
): ParsedPeriodValue {
  const trimmed = value?.trim();
  if (!trimmed || mode == null) {
    return { month: null, quarter: null, halfYear: null, year: null };
  }

  switch (mode) {
    case PeriodType.Month: {
      const parts = trimmed.split("/");
      const month = Number.parseInt(parts[0] ?? "", 10);
      const year = Number.parseInt(parts[1] ?? "", 10);
      if (!Number.isFinite(month) || !Number.isFinite(year)) {
        return { month: null, quarter: null, halfYear: null, year: null };
      }
      return { month, quarter: null, halfYear: null, year };
    }

    case PeriodType.Quarter: {
      const parts = trimmed.replace(/^Q/i, "").split("/");
      const quarter = Number.parseInt(parts[0] ?? "", 10);
      const year = Number.parseInt(parts[1] ?? "", 10);
      if (!Number.isFinite(quarter) || !Number.isFinite(year)) {
        return { month: null, quarter: null, halfYear: null, year: null };
      }
      return { month: null, quarter, halfYear: null, year };
    }

    case PeriodType.HaftYear: {
      const year = Number.parseInt(trimmed.slice(-4), 10);
      const upper = trimmed.toUpperCase();
      const halfYear = upper.startsWith("H1") ? 1 : upper.startsWith("H2") ? 2 : null;
      if (!Number.isFinite(year) || halfYear == null) {
        return { month: null, quarter: null, halfYear: null, year: null };
      }
      return { month: null, quarter: null, halfYear, year };
    }

    case PeriodType.Year: {
      const year = Number.parseInt(trimmed, 10);
      if (!Number.isFinite(year)) {
        return { month: null, quarter: null, halfYear: null, year: null };
      }
      return { month: null, quarter: null, halfYear: null, year };
    }

    default:
      return { month: null, quarter: null, halfYear: null, year: null };
  }
}

export function periodSortKey(value: string, mode: PeriodType | null): number | null {
  const parsed = parseSinglePeriodValue(value, mode);
  if (parsed.year == null) return null;
  if (mode === PeriodType.Month && parsed.month != null) return parsed.year * 100 + parsed.month;
  if (mode === PeriodType.Quarter && parsed.quarter != null) return parsed.year * 10 + parsed.quarter;
  if (mode === PeriodType.HaftYear && parsed.halfYear != null) return parsed.year * 10 + parsed.halfYear;
  if (mode === PeriodType.Year) return parsed.year;
  return null;
}

export function isInvalidPeriodRange(
  fromValue: string,
  toValue: string,
  mode: PeriodType | null,
): boolean {
  if (!fromValue || !toValue || mode == null) return false;
  const fromKey = periodSortKey(fromValue, mode);
  const toKey = periodSortKey(toValue, mode);
  if (fromKey == null || toKey == null) return false;
  return fromKey > toKey;
}

export function buildSupportedPeriodTypeOptions(
  support: PeriodSupportDto | null,
): SearchableSelectOption[] {
  if (!support) return [];
  const options: SearchableSelectOption[] = [];
  if (support.hasMonth) options.push({ id: String(PeriodType.Month), name: PERIOD_TYPE_LABELS[PeriodType.Month] });
  if (support.hasQuarter) options.push({ id: String(PeriodType.Quarter), name: PERIOD_TYPE_LABELS[PeriodType.Quarter] });
  if (support.hasHalfYear) options.push({ id: String(PeriodType.HaftYear), name: PERIOD_TYPE_LABELS[PeriodType.HaftYear] });
  if (support.hasYear) options.push({ id: String(PeriodType.Year), name: PERIOD_TYPE_LABELS[PeriodType.Year] });
  return options;
}

export function buildPeriodRangeOptions(
  mode: PeriodType | null,
  referenceYear = new Date().getFullYear(),
): SearchableSelectOption[] {
  if (mode == null || mode === PeriodType.None || mode === PeriodType.Unknown) return [];
  const startYear = Math.min(2023, referenceYear - 3);
  const endYear = referenceYear + 1;
  const years: number[] = [];
  for (let year = endYear; year >= startYear; year -= 1) years.push(year);

  if (mode === PeriodType.Year) {
    return years.map((year) => ({ id: String(year), name: String(year) }));
  }

  if (mode === PeriodType.HaftYear) {
    const items: SearchableSelectOption[] = [];
    for (const year of years) {
      items.push({ id: `H2/${year}`, name: `H2/${year} · 6 tháng cuối` });
      items.push({ id: `H1/${year}`, name: `H1/${year} · 6 tháng đầu` });
    }
    return items;
  }

  if (mode === PeriodType.Quarter) {
    const items: SearchableSelectOption[] = [];
    for (const year of years) {
      for (let q = 4; q >= 1; q -= 1) {
        items.push({ id: `Q${q}/${year}`, name: `Q${q}/${year}` });
      }
    }
    return items;
  }

  if (mode === PeriodType.Month) {
    const items: SearchableSelectOption[] = [];
    for (const year of years) {
      for (let m = 12; m >= 1; m -= 1) {
        const label = `${String(m).padStart(2, "0")}/${year}`;
        items.push({ id: label, name: label });
      }
    }
    return items;
  }

  return [];
}

function parseOptionalInt(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed || trimmed === "-1") return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

export function buildKpiReportFiltersPayload(
  filters: KpiReportFilters,
  periodSupport: PeriodSupportDto | null,
): KpiReportFilterPayload {
  const periodTypeRaw = parseOptionalInt(filters.periodType);
  const periodType = periodTypeRaw != null ? (periodTypeRaw as PeriodType) : null;
  const from = parseSinglePeriodValue(filters.fromValue, periodType);
  const to = parseSinglePeriodValue(filters.toValue, periodType);
  const keyword = filters.keyword.trim();

  return {
    Keyword: keyword ? keyword : null,
    EvaluationTypeId: parseOptionalInt(filters.evaluationTypeId),
    periodType,
    periods: periodSupport,
    CompanyId: parseOptionalInt(filters.companyId),
    DepartmentId: parseOptionalInt(filters.departmentId),
    JobPositionId: parseOptionalInt(filters.jobPositionId),
    FromMonth: from.month,
    ToMonth: to.month,
    FromQuarter: from.quarter,
    ToQuarter: to.quarter,
    FromYear: from.year,
    ToYear: to.year,
    FromHalfYear: from.halfYear,
    ToHalfYear: to.halfYear,
  };
}

export function formatScore(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return value.toFixed(2);
}

export type ScoreTier = "excellent" | "good" | "average" | "low";

export function scoreTierOf(score: number): { tier: ScoreTier; label: string } {
  if (score >= 85) return { tier: "excellent", label: "Xuất sắc" };
  if (score >= 65) return { tier: "good", label: "Khá tốt" };
  if (score >= 40) return { tier: "average", label: "Trung bình" };
  return { tier: "low", label: "Cần cải thiện" };
}

export function employeeInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return "NV";
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}
