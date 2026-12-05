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

export type ScoreTier = "excellent" | "good" | "average" | "low";

export interface ScoreTierMeta {
  tier: ScoreTier;
  label: string;
  badgeTone: "green" | "blue" | "orange" | "red";
  textClass: string;
  barClass: string;
}

export type RoleTagTone = "blue" | "purple" | "green" | "orange" | "neutral";

export interface ReportTableRow extends KpiReportItemDto {
  _rowKey: string;
}
