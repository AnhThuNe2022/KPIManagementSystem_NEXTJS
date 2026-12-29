/**
 * SINGLE ADAPTER LAYER isolating all backend .NET path typos, casing quirks,
 * and DTO oddities so feature code remains clean and maintainable.
 */
export const BACKEND_PATHS = {
  // Auth
  authLogin: "/auth/login",
  authForgotPassword: "/auth/forgot-password",
  authResetPassword: "/auth/reset-password",

  // Company
  companyAll: "/company/all",
  companyByManager: "/company/by-manager",

  // Department (mixed casing preserved for upstream .NET)
  departmentGetAll: "/department/get-all-department",
  departmentGetByFilter: "/department/get-by-filter",
  departmentCreate: "/Department/dto",
  departmentUpdate: "/Department/updatedto",
  departmentDelete: (id: string) => `/Department/${encodeURIComponent(id)}`,

  // Condition Assignments (mixed casing preserved)
  conditionGetAll: "/conditionassignments/get-all",
  conditionGetAllPaged: "/ConditionAssignments/get-all-paged",
  conditionCreate: "/ConditionAssignments",
  conditionById: (id: string) => `/ConditionAssignments/${encodeURIComponent(id)}`,
  conditionResponsibleHr: "/ConditionAssignments/responsible-hr",
  conditionDetailSync: "/ConditionAssignmentDetail/sync",

  // Employee Info (mixed casing preserved)
  employeeByFilter: "/employeeInfor/get-user-by-filter",
  employeeInforRoot: "/employeeinfor/infor",
  employeeInforPaged: "/employeeinfor/infor/paged",
  employeeInfor: (userId: string) => `/employeeinfor/infor/${encodeURIComponent(userId)}`,
  employeePassword: (userId: string) => `/employeeinfor/password/${encodeURIComponent(userId)}`,
  jobPosition: "/jobposition",
  role: "/role",

  // User Organizations
  userOrgGetPage: "/userorganizations/get-page",
  userOrgGetPageSearch: "/userorganizations/get-page-search",
  userOrgUpsert: (userId: string) => `/userorganizations/upsert?userId=${encodeURIComponent(userId)}`,

  // Evaluations (backend typos "evaualtion" & "Evalaution" isolated strictly here)
  evaluationGetPage: "/KPIEvaluation/evaualtion/get-page",
  evaluationPending: "/KPIEvaluation/pending",
  evaluationReviewed: "/KPIEvaluation/reviewed",
  evaluationStatuses: "/TemplateLevel/get-all-status",
  statusOptions: "/status/options",
  evaluationChangeStatus: "/KPIEvaluation/ChangeStatusEval",
  evaluationReviewAction: (id: string) => `/KPIEvaluation/review-action/${encodeURIComponent(id)}`,
  evaluationReviewActionMany: "/KPIEvaluation/review-action-many",
  evaluationById: (id: string) => `/KPIEvaluation/${encodeURIComponent(id)}`,
  evaluationByIdAndStep: (id: string, stepId: string) =>
    `/KPIEvaluation/${encodeURIComponent(id)}/${encodeURIComponent(stepId)}`,
  evaluationMy: "/KPIEvaluation/my",
  evaluationGenerateSteps: "/KPIEvaluation/generate-evaluation-steps",
  evaluationBuildRowEval: "/KPIEvaluation/build-row-eval",
  evaluationGetListStep: "/KPIEvaluation/get-list-step",
  evaluationApprovalFilter: "/KPIEvaluationApproval/filter",
  evaluationSteps: (id: string) => `/KPIEvaluation/GetListSteps/${encodeURIComponent(id)}`,
  evaluationDefByIds: "/KPIEvaluation/GetListEvalautionAndDefByIds",
  formsDefinition: "/forms/definition",
  templatePeriodsAll: "/TemplatePeriods/all",
  kpiEmailAlert: "/kpi/email-alert",
  kpiReports: "/kpi/kpi-reports",
  kpiReportDetail: "/kpi/kpi-report-detail",
  kpiReportsExport: "/kpi/export",
  kpiReviewByStatus: "/kpi/review-by-status",
  kpiReviewByScoreRank: "/kpi/review-by-score-rank",
  kpiTopEmployeeScore: "/kpi/top-employee-score",
  kpiStepsByEvaluation: (evaluationId: string) =>
    `/kpi/by-evaluation/${encodeURIComponent(evaluationId)}`,
  kpiManageSteps: "/kpi/manage-steps",
  evaluationSendEmailAlert: "/kpievaluation/SendEmailAlert",

  // Export File
  exportEvaluation: "/ExportFile/ExportEvaluation",
  exportEvaluationZip: "/ExportFile/ExportEvaluationZip",
  exportListEvaluation: "/ExportFile/ExportListEvaluation",
  exportSummaryEvaluation: "/ExportFile/ExportSummaryEvaluation",
  exportEvaluationStatus: "/ExportFile/ExportEvaluationStatus",
  exportEvaluationScore: "/ExportFile/ExportEvaluationScore",
  exportEmployees: "/ExportFile/ExportEmployee",
  exportEmployeeTemplate: "/ExportFile/download-template",
  importEmployeeValidate: "/ExportFile/Validate",
  importEmployeeValidateSystemCode: "/ExportFile/validate-update-systemcode",
  importEmployeeConfirm: "/ExportFile/Confirm",
  importEmployeeConfirmSystemCode: "/ExportFile/confirm-update-systemcode",

  // KPI Periods, Types, Templates (trailing slash on update-period/ preserved)
  periodCreate: "/kpi-evaluation-periods/create",
  periodUpdate: "/kpi-evaluation-periods/update-period/",
  periodDelete: (id: string) => `/kpi-evaluation-periods/delete/${encodeURIComponent(id)}`,
  periodGetById: (id: string) => `/kpi-evaluation-periods/get-by-id/${encodeURIComponent(id)}`,
  periodGetAll: "/kpi-evaluation-periods/get-all",
  periodGetPage: "/kpi-evaluation-periods/get-page",
  periodGetSupport: (typeId: string) =>
    `/kpi-evaluation-periods/get-periods-support/${encodeURIComponent(typeId)}`,
  evaluationTypesGetAll: "/kpi-evaluation-types/get-all",
  kpiTemplateList: "/KPITemplate",

  // Menus
  menusMy: "/menus/my",
  menusTree: "/menus/tree",
  menusRoot: "/menus",
  menusById: (id: string) => `/menus/${encodeURIComponent(id)}`,

  // Notifications (mixed casing preserved)
  notificationsRoot: "/Notifications",
  notificationsAll: "/Notifications/all",
  notificationsMarkRead: (id: string) => `/Notifications/mark-read/${encodeURIComponent(id)}`,
  notificationsMarkAllRead: "/Notifications/mark-all-read",
  notificationsById: (id: string) => `/Notifications/${encodeURIComponent(id)}`,
  notificationsSendMessage: "/notifications/sendMessage",
  notificationsConversation: "/notifications/conversation",

  // Permissions
  permissionPath: (segments: string[]) =>
    segments.length ? `/permission/${segments.map(encodeURIComponent).join("/")}` : "/permission",

  // Summary
  summaryCompile: "/KPIEvaluation/compileEvaluation",
  summaryDetail: "/KPIEvaluation/compileEvaluationDetail",

  // Background Jobs
  backgroundJobs: "/backgroundjobs",
  backgroundJobsStatistics: "/backgroundjobs/statistics",
  backgroundJobById: (id: string) => `/backgroundjobs/${encodeURIComponent(id)}`,
  backgroundJobAttempts: (id: string) => `/backgroundjobs/${encodeURIComponent(id)}/attempts`,

  // B2 / P2 Salary Evaluation
  b2SalaryEvaluation: "/b2-salary-evaluation",
  b2SalaryEvaluationP2ById: (id: string) =>
    `/b2-salary-evaluation/p2/${encodeURIComponent(id)}`,
  b2SalaryEvaluationDefinitionById: (id: string) =>
    `/b2-salary-evaluation/${encodeURIComponent(id)}/definition`,
  b2SalaryEvaluationExportIndividual: "/b2-salary-evaluation/ExportIndividualEvaluations",
  b2SalaryEvaluationEmployeeMonths: "/b2-salary-evaluation/employee-months",
  b2SalaryEvaluationRules: "/b2-salary-evaluation/rules",
  b2SalaryEvaluationExport: "/b2-salary-evaluation/export",
  b2SalaryEvaluationSummaryExport: "/b2-salary-evaluation/summary/export",
  b2SalaryEvaluationImportPreview: "/b2-salary-evaluation/import/preview",
  b2SalaryEvaluationImportPreviewSession: (sessionId: string) =>
    `/b2-salary-evaluation/import/preview/${encodeURIComponent(sessionId)}`,
  b2SalaryEvaluationImportPreviewExport: "/b2-salary-evaluation/import/preview/export",
  b2SalaryEvaluationImportConfirm: "/b2-salary-evaluation/import/confirm",
} as const;

export const POSITIVE_INT_ID_RE = /^[1-9]\d*$/;
export const PERMISSION_SEGMENT_RE = /^[a-zA-Z0-9_.@-]+$/;

/** Maps numeric rolePage from FE to upstream string expected by /KPIEvaluation/reviewed. */
export function mapReviewedRolePage(raw: string | null): string | null {
  if (!raw) return null;
  if (raw === "5" || raw.toUpperCase() === "HR") return "HR";
  if (raw === "2" || raw === "ManagerMid") return "ManagerMid";
  return raw;
}
