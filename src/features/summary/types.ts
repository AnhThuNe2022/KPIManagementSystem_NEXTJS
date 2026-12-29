export type SummaryMode = "HrSummary" | "SummaryDirector" | "SummaryVerticalManager";

export type SummaryScreenType = "Summary" | "HistorySummary";

export function isValidSummaryMode(value: string): value is SummaryMode {
  return (
    value === "HrSummary" ||
    value === "SummaryDirector" ||
    value === "SummaryVerticalManager"
  );
}

export interface SummaryFilters {
  companyIds: string[];
  typeId: string;
  periodId: string;
  jobPositionId: string;
}

export interface SummaryRow {
  period: string;
  periodId: number;
  periodName: string;
  jobPosition: string;
  companyId: number;
  companyName: string;
  totalEval: number;
}

export interface SummaryEvaluationColumn {
  key: string;
  title: string;
  value?: string | number | null;
}

export interface SummaryEvaluationInfo {
  isDisplay: boolean;
  columns: SummaryEvaluationColumn[];
}

export interface SummaryDetail {
  evalId: number;
  userId: string;
  userName: string;
  jobName: string | null;
  departmentName: string | null;
  companyCode: string;
  companyName: string;
  periodName: string;
  templateCode: string;
  status: string;
  displayStatus?: string | null;
  statusDisplay: string;
  isCanApprove: boolean;
  isReject: boolean;
  userDoing: string;
  note: string | null;
  noteVerticalManager?: string | null;
  score: number | null;
  managerSocre: number | null;
  rPercent: number | null;
  band: string | null;
  evaluationSummary?: SummaryEvaluationInfo | null;
  startDate: string;
  endDate: string;
}

export interface SummaryDetailFilters {
  status: string;
  keyword: string;
  companyId: string;
  departmentId: string;
}

export type SummaryNoteField = "note" | "noteVerticalManager";

export const REVIEW_CUSTOM_STATUS = {
  ManagerSeniorReviewing: 6,
  VerticalManagerReviewing: 22,
} as const;

export type ReviewCustomStatusValue =
  (typeof REVIEW_CUSTOM_STATUS)[keyof typeof REVIEW_CUSTOM_STATUS];

export interface ReviewCustomUser {
  Id: number | null;
  UserId: string;
  StatusCustom: ReviewCustomStatusValue;
}
