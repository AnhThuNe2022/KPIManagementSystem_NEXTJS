export interface LookupOption {
  id: string;
  name: string;
}

export interface TemplatePeriodLookupDto {
  id?: number;
  templateId: number;
  isActive?: boolean | null;
  name?: string | null;
}

export interface EvaluationPeriodLookupOption extends LookupOption {
  templatePeriodDtos?: TemplatePeriodLookupDto[];
}

export interface EvaluationTypeOption extends LookupOption {
  periods: EvaluationPeriodLookupOption[];
}

export interface EvaluationDto {
  id: number;
  userId?: string;
  name?: string | null;
  email?: string | null;
  status: string;
  displayStatus?: string | null;
  templateId?: number | null;
  systemCode?: string | null;
  companyCode?: string | null;
  departmentName?: string | null;
  period?: string | null;
  templateName?: string | null;
  submitDate?: string | null;
  strDirectManager?: string | null;
  evalPeriodTemplateId?: number | null;
}

export interface PendingEvaluationDto {
  id: number;
  userCode: string | null;
  userName: string | null;
  departmentName: string | null;
  periodLabel: string | null;
  submittedDate: string | null;
  selfScore: number | null;
  status: string;
  displayStatus?: string | null;
  sysTemCode: string | null;
  stepId: number;
  isRejected: boolean;
  reason: string | null;
  companyCode: string | null;
}

export interface PendingEvaluationFilters {
  keyword: string;
  companyId: string;
  departmentId: string;
  typeId: string;
  periodId: string;
}

export interface ReviewedEvaluationDto {
  id: number;
  employeeCode: string | null;
  employeeName: string | null;
  departmentName: string | null;
  periodLabel: string | null;
  status: string;
  displayStatus?: string | null;
  approvedDate: string | null;
  approverName: string | null;
  rejectedReason: string | null;
  totalScore: number | null;
  managerSocre: number | null;
  band: string | null;
  evalid?: number;
}

export interface ReviewedEvaluationFilters {
  keyword: string;
  companyId: string;
  departmentId: string;
  typeId: string;
  periodId: string;
  status: string;
  from: string;
  to: string;
}

export interface GeneralHrEvaluationDto {
  id: number;
  userId: string;
  name: string | null;
  email: string | null;
  status: string;
  displayStatus?: string | null;
  templateId: number | null;
  systemCode: string | null;
  companyCode: string | null;
  departmentName: string | null;
  period: string | null;
  templateName: string | null;
  submitDate: string | null;
  strDirectManager: string | null;
  evalPeriodTemplateId?: number | null;
}

export interface GeneralHrFilters {
  keyword: string;
  companyId: string;
  departmentId: string;
  reviewerId: string;
  typeId: string;
  periodId: string;
  statuses: string[];
}

export interface ApprovalHistoryEntry {
  approvalId?: number;
  approverName: string | null;
  approverUserId?: string | null;
  approvalLevel?: string | null;
  status?: string | null;
  displayStatus?: string | null;
  statusValue?: string | null;
  comment?: string | null;
  createdAt?: string | null;
}

export interface EvaluationApprover {
  id: number;
  userName: string | null;
  systemCode?: string | null;
  status?: string | null;
  displayStatus?: string | null;
  isApprove: boolean;
  approvalDate?: string | null;
  message?: string | null;
}

export interface TemplateStatusOption {
  status: number;
  stepStatus?: string | null;
  displayStatus?: string | null;
  id?: string | number | null;
  name?: string | null;
  role?: string | number | null;
  roleName?: string | null;
  conditionStatus?: string | null;
  conditionName?: string | null;
  conditionStatusDisplayName?: string | null;
  level?: number | null;
  isRequired?: boolean | null;
  isAllUserApproveRequired?: boolean | null;
}

export interface EvaluationStepAssignmentDto {
  stepId: number;
  evaluationId: number;
  templateLevelId: number;
  userId: string;
  userOrganizationId: number | null;
  fullName: string | null;
  userName: string | null;
  systemCode: string | null;
  status: string | number | null;
  statusName: string | null;
  role: string | number | null;
  roleName: string | null;
  conditionStatus: string | null;
  isApprove: boolean;
  isRequired: boolean;
}

export interface StepSearchUserOption {
  userId: string;
  userOrganizationId: number;
  fullName: string;
  userName: string | null;
  systemCode: string | null;
  employeeCode: string | null;
  jobTitle: string | null;
  companyName: string | null;
  companyCode: string | null;
  departmentName: string | null;
}

export interface ManageStepsAddItem {
  templateLevelId: number;
  userId: string;
  userOrganizationId: number;
}

export interface ManageStepsUpdateItem {
  stepId: number;
  templateLevelId: number;
  userId: string;
  userOrganizationId: number;
}

export interface ManageStepsDeleteItem {
  stepId: number;
}

export interface ManageStepsRequest {
  evaluationId: number;
  add?: ManageStepsAddItem[];
  update?: ManageStepsUpdateItem[];
  delete?: ManageStepsDeleteItem[];
}

export type InitEvaluationStepItem = ManageStepsAddItem;

export interface EvaluationTemplateDto {
  id: number;
  templateCode?: string | null;
  templateName: string;
}

export interface EvaluationPeriodTemplateDto {
  templateId: number;
  templateName: string;
}

export interface EvaluationPeriodDto {
  id: number;
  periodType: string | number;
  name: string;
  year: number | null;
  month: number | null;
  quarter: number | null;
  isActive: boolean | null;
  startDate: string | null;
  endDate: string | null;
  evaluationTypeId: number | null;
  templateId?: number | null;
  listTemplateId?: number[] | null;
  templatePeriodDtos?: EvaluationPeriodTemplateDto[] | null;
  statusPeriod?: string | number | null;
  createdById?: number | null;
  createdAt?: string | null;
}

export type EvaluationTimelineState = "Past" | "Current" | "Future" | string;

export interface EvaluationTimelineStepDto {
  id?: number | null;
  level: number;
  status?: string | null;
  displayStatus?: string | null;
  evaluationId?: number | null;
  templateLevelId: number;
  userId?: string | null;
  userName: string;
  fullName?: string | null;
  message: string;
  systemCode: string;
  actionStatus: string;
  timelineType: number | string;
  approvalDate?: string | null;
  isApprove: boolean;
  isAllUserApproveRequired?: boolean | null;
}

export interface EvaluationTimelineSummaryDto {
  totalSteps: number;
  completedSteps: number;
  evaluationTimelineDTOs: EvaluationTimelineStepDto[];
}

export type TemplatePeriodType = "None" | "Year" | "Month" | "HaftYear" | "Quarter" | string;

export interface TemplatePeriodItemDto {
  date: string;
  templatePeriodId: number;
  typePeriodHaftYear: number | null;
  quarter: number | null;
}

export interface TemplatePeriodGroupDto {
  periodType: number;
  periodTypeName: string;
  periods: TemplatePeriodItemDto[];
}

export interface EvaluationTypePeriodDto {
  evaluationTypeId: number;
  evaluationTypeCode: string;
  evaluationTypeName: string;
  periodTypes: TemplatePeriodGroupDto[];
}

export interface TemplatePeriodOption {
  templatePeriodId: string;
  evaluationTypeId: string;
  evaluationTypeName: string;
  periodType: TemplatePeriodType;
  periodTypeName: string;
  year: string;
  month: string;
  quarter: string;
  halfYear: string;
  status: string;
  name: string;
}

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
  ActualValue?: number | null;
  ManagerActualValue?: number | null;
  ManagerScore?: number | null;
  ManagerNote?: string;
  UserOrganizationId?: number | null;
}

export enum ReviewActionType {
  Drafted = 0,
  Approved = 1,
  Rejected = 2,
  Submitted = 3,
  ChangeStatus = 4,
}

export interface GeneralReviewRequest {
  Action: ReviewActionType;
  Comment?: string | null;
  ExtraData?: Record<string, unknown> | null;
  ListUserCustom?: unknown[];
  isSaveDraft?: boolean;
  StatusChange?: number | null;
  StepId?: number | null;
  Items?: ItemManagerInput[] | null;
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
  displayStatus?: string | null;
  rejectedReason?: string | null;
  totalScore?: number | null;
  listKpiEvaluationRuleRows?: KPIEvaluationRuleRowDto[] | null;
  items: KPIEvaluationItemDto[];
  extraData: Record<string, unknown>;
}

export interface FormFieldOption {
  value: string;
  label: string;
}

export interface ReviewerFieldValue {
  stepId: number;
  userOrganizationId: number;
  userOrganizationName: string;
  companyId: number;
  companyName?: string | null;
  value?: unknown;
}

export interface FormFieldDto {
  id: number;
  key?: string | null;
  selectionGroup?: string | null;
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
