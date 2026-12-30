export type B2ViewMode = "vertical" | "horizontal" | "monthly";

export interface B2MonthExtraData {
  total_contract_income?: number | null;
  p2_base_monthly_bonus?: number | null;
  p2_score?: number | null;
  standard_working_days?: number | null;
  bonus_working_days?: number | null;
  p2_proposed_amount?: number | null;
  p2_coefficient?: string | number | null;
  [key: string]: unknown;
}

export interface B2MonthScore {
  month: number;
  periodId: number | null;
  templatePeriodId: number | null;
  evaluationId: number | null;
  totalScore: number | null;
  note: string;
  extraData: B2MonthExtraData;
}

export interface B2SalaryEvaluationRow {
  userOrganizationId: number;
  userId: string;
  systemCode: string | null;
  employeeName: string;
  companyId: number;
  companyName: string;
  companyCode: string;
  departmentId: number | null;
  departmentName: string | null;
  jobTitle: string | null;
  months: B2MonthScore[];
}

export interface B2SalaryFilters {
  year: number;
  companyId: string;
  departmentId: string;
  keyword: string;
}

export interface B2EmployeeMonthUpdateItem {
  Month: number;
  TotalContractIncome: number | null;
  P2BaseMonthlyBonus: number | null;
  P2Coefficient: number;
  StandardWorkingDays: number | null;
  BonusWorkingDays: number | null;
  P2ProposedAmount: number | null;
  Note: string;
}

export interface B2EmployeeMonthsUpdatePayload {
  Year: number;
  UserOrganizationId: number;
  Months: B2EmployeeMonthUpdateItem[];
}

export interface B2ScoreRule {
  minScore: number | null;
  maxScore: number | null;
  minOperator: string | null;
  maxOperator: string | null;
  htFactor: string;
  priority: number;
}

export interface B2ImportPreviewRow {
  rowNumber: number;
  userOrganizationId: number | null;
  systemCode: string | null;
  companyCode: string | null;
  companyId: number | null;
  employeeName: string | null;
  companyName: string | null;
  departmentName: string | null;
  jobTitle: string | null;
  note: string | null;
  currentNote: string | null;
  monthValues: string[];
  importMonth: number | null;
  evaluationPeriodStatus: string | null;
  extraData: B2MonthExtraData;
  currentExtraData: B2MonthExtraData;
  currentMonthValues: Array<number | null>;
  changedMonths: number[];
  errors: string[];
  hasP2Data: boolean;
  hasScores: boolean;
  hasChanges: boolean;
  isValid: boolean;
}

export interface B2ImportPreviewResponse {
  sessionId: string;
  year: number;
  rows: B2ImportPreviewRow[];
}
