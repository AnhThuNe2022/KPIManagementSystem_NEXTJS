export interface KPIEvaluationItemDto {
  id: number;
  kpiIndicatorId: number;
  kpiIndicatorName?: string | null;
  kpiGroupId: number;
  kpiGroupName?: string | null;
  actualValue?: number | null;
  score?: number | null;
  evaluationGuide?: string | null;
  managerActualValue?: number | null;
  managerScore?: number | null;
  userOrganizationId?: number | null;
  userOrganizationName?: string | null;
  target?: number | null;
  weight?: number | null;
  unit?: string | null;
  formula?: string | null;
  isRoleEdit?: boolean;
  isRoleEditMyself?: boolean;
  managerNote?: string | null;
}

export interface EvaluationManagerHeaderDto {
  userOrganizationId?: number | null;
  name?: string | null;
}

export interface EvaluationUiRowDto {
  title: string;
  items?: (KPIEvaluationItemDto | null)[] | null;
  myself?: KPIEvaluationItemDto | null;
}

export interface EvaluationUiBlockDto {
  kpiGroupName: string;
  groupKey: string;
  groupWeight: number;
  managers: EvaluationManagerHeaderDto[];
  rows: EvaluationUiRowDto[];
  totalRow?: EvaluationUiRowDto | null;
}

export interface ItemManagerInput {
  Id: number;
  KPIIndicatorId: number;
  Score?: number | null;
  ManagerActualValue?: number | null;
  ManagerScore?: number | null;
  ManagerNote?: string;
  UserOrganizationId?: number | null;
}

export interface GeneralReviewRequest {
  Action: ActionHistoty;
  Comment?: string | null;
  ExtraData?: Record<string, unknown> | null;
  ListUserCustom?: unknown[];
  isSaveDraft?: boolean;
  StatusChange?: number | null;
  StepId?: number | null;
  Items?: ItemManagerInput[] | null;
}

export interface KPIEvaluationDto {
  id: number;
  userId?: string | null;
  userFullName?: string | null;
  systemcodeEmployee?: string | null;
  managerDirect?: string | null;
  systemcodeDirectManager?: string | null;
  jobDirectManager?: string | null;
  systemcodeManagerDirect?: string | null;
  departmentName?: string | null;
  jobPositionName?: string | null;
  kpiTemplateId?: number | null;
  kpiTemplateName?: string | null;
  period?: string | null;
  periodName?: string | null;
  periodType?: number | string | null;
  status: string;
  rejectedReason?: string | null;
  totalScore?: number | null;
  listKpiEvaluationRuleRows?: KPIEvaluationRuleRowDto[] | null;
  items: KPIEvaluationItemDto[];
  extraData: Record<string, unknown>;
}

export enum ActionHistoty {
  Drafted = 0,
  Approved,
  Rejected,
  Submitted,
  ChangeStatus,
}

export interface KPIEvaluationRuleRowDto {
  minScore?: number | null;
  maxScore?: number | null;
  minOperator?: string | null;
  maxOperator?: string | null;
  resultText: string;
  priority: number;
  scoreRangeText: string;
  htFactor?: string | null;
  isOverride?: boolean;
}

export interface FormFieldOption {
  value: string;
  label: string;
}

export interface FormFieldDto {
  id: number;
  key?: string | null;
  value?: string | null;
  label?: string | null;
  type: string;
  parentType?: string | null;
  parentKey?: string | null;
  rowId?: string | null;
  reviewerFieldValue?: ReviewerFieldValue | null;
  currentStepId?: number | null;
  required?: boolean;
  isRequired?: boolean;
  lines?: number | null;
  options?: Record<string, string> | null;
  optionsTable?: FormFieldOption[];
  optionsString?: string | null;
  order?: number;
  isVisible?: boolean;
}

export interface RepeatOption {
  repeat?: { enabled?: boolean; scope?: string; context?: string } | null;
}

export interface ReviewerFieldValue {
  stepId: number;
  userOrganizationId: number;
  userOrganizationName: string;
  companyId: number;
  companyName?: string | null;
  value?: unknown;
}

export interface FormSectionDto {
  id: number;
  title: string;
  order: number;
  type?: number | string | null;
  fields: FormFieldDto[];
}

export interface FormDefinitionDto {
  id: number;
  role?: string | null;
  code?: string | null;
  title?: string | null;
  sections: FormSectionDto[];
}
