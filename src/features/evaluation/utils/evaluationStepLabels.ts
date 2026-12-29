import {
  ConditionStatus,
  EvaluationStatus,
  NUMERIC_EVALUATION_STATUS_MAP,
  resolveConditionStatus,
  resolveEvaluationStatus,
  type EvaluationStatusKey,
} from "@/design-system/registries";
import { UserRoleSystem } from "@/features/auth/types";
import type { TemplateStatusOption } from "../types";

export type StepStatusTone = "info" | "primary" | "warning" | "success" | "error" | "default";

const CONDITION_TONE_MAP: Record<string, StepStatusTone> = {
  [ConditionStatus.ByDepartment.toLowerCase()]: "info",
  bydepartment: "info",
  [ConditionStatus.ByCustom.toLowerCase()]: "primary",
  [ConditionStatus.ByUnitHR.toLowerCase()]: "warning",
  [ConditionStatus.ByUnitHRHistory.toLowerCase()]: "default",
  [ConditionStatus.ByUnitHRCompile.toLowerCase()]: "success",
  [ConditionStatus.ByUnitHRCompileHistory.toLowerCase()]: "default",
};

const EVALUATION_TONE_MAP: Record<EvaluationStatusKey, StepStatusTone> = {
  [EvaluationStatus.Unknown]: "default",
  [EvaluationStatus.Drafted]: "default",
  [EvaluationStatus.Submitted]: "info",
  [EvaluationStatus.ManagerMidReviewing]: "info",
  [EvaluationStatus.DirectManagerReviewing]: "info",
  [EvaluationStatus.HRReviewing]: "warning",
  [EvaluationStatus.CompileHRList]: "warning",
  [EvaluationStatus.CompileChiefOfStaffList]: "warning",
  [EvaluationStatus.ManagerSeniorReviewing]: "primary",
  [EvaluationStatus.VerticalManagerReviewing]: "primary",
  [EvaluationStatus.ChairManReviewing]: "primary",
  [EvaluationStatus.DirectorReviewCompileHRList]: "primary",
  [EvaluationStatus.ChairManReviewCompile]: "primary",
  [EvaluationStatus.DepartmentHeadReviewing]: "primary",
  [EvaluationStatus.DirectorReviewing]: "primary",
  [EvaluationStatus.DeputyDirector]: "primary",
  [EvaluationStatus.DepartmentDirector]: "primary",
  [EvaluationStatus.HRContractReviewing]: "warning",
  [EvaluationStatus.HRDepartmentReviewing]: "warning",
  [EvaluationStatus.SentHR]: "success",
  [EvaluationStatus.Imported]: "success",
  [EvaluationStatus.Over]: "success",
  [EvaluationStatus.Rejected]: "error",
  Approved: "success",
  Pending: "warning",
  ChangeStatus: "default",
};

const ROLE_LABEL_MAP: Record<string, string> = {
  admin: "Quản trị viên",
  managermid: "Quản lý trực tiếp",
  employee: "Nhân viên",
  managersenior: "Quản lý cấp cao",
  hr: "HR",
  chairman: "Chủ tịch",
  directorsystem: "Tổng giám đốc",
  chiefofstaff: "Chánh văn phòng",
  departmenthead: "Giám đốc ban",
  hrsummary: "HR tổng hợp",
  hrcontractmanagement: "HR quản lý HĐLĐ",
};

const NUMERIC_ROLE_NAME_MAP: Record<number, string> = {
  [UserRoleSystem.Admin]: "Admin",
  [UserRoleSystem.ManagerMid]: "ManagerMid",
  [UserRoleSystem.Employee]: "Employee",
  [UserRoleSystem.ManagerSenior]: "ManagerSenior",
  [UserRoleSystem.HR]: "HR",
  [UserRoleSystem.ChairMan]: "ChairMan",
  [UserRoleSystem.DirectorSystem]: "DirectorSystem",
  [UserRoleSystem.ChiefOfStaff]: "ChiefOfStaff",
  [UserRoleSystem.DepartmentHead]: "DepartmentHead",
  [UserRoleSystem.HRSummary]: "HRSummary",
  [UserRoleSystem.Unknown]: "Unknown",
  [UserRoleSystem.HRContractManagement]: "HRContractManagement",
};

export const STEP_PILL_BASE_CLASS =
  "inline-flex items-center whitespace-nowrap rounded-full text-xs font-bold";

export const STEP_REQUIRED_PILL_CLASS =
  "inline-flex items-center rounded-full bg-[var(--deoca-red)] px-2 py-[1px] text-xs font-bold text-[var(--shell-on-wedge)]";

export const STEP_ADD_TAG_CLASS =
  "inline-flex items-center whitespace-nowrap rounded-full border border-[var(--ribbon-green-border)] bg-[var(--ribbon-green-bg)] px-2 py-0.5 text-xs font-bold text-[var(--ribbon-green-ink)]";

export const STEP_DEL_TAG_CLASS =
  "inline-flex items-center whitespace-nowrap rounded-full border border-[var(--ribbon-red-border)] bg-[var(--ribbon-red-bg)] px-2 py-0.5 text-xs font-bold text-[var(--ribbon-red-ink)]";

export const STEP_APPROVED_TAG_CLASS =
  "inline-flex items-center whitespace-nowrap rounded-full border border-[var(--ribbon-blue-border)] bg-[var(--ribbon-blue-bg)] px-2 py-[1px] text-xs font-bold text-[var(--ribbon-blue-ink)]";

export const STEP_DUP_TAG_CLASS =
  "inline-flex items-center whitespace-nowrap rounded-full border border-[var(--ribbon-neutral-border)] bg-[var(--ribbon-neutral-bg)] px-2 py-0.5 text-xs font-bold text-[var(--ribbon-neutral-ink)]";

export const STEP_ROLE_PILL_CLASS =
  "ds-step-rolePill inline-flex max-w-full items-center truncate whitespace-nowrap rounded-full px-[11px] py-[3px] text-xs font-bold";

export const STEP_GROUP_CARD_CLASS =
  "overflow-hidden rounded-[14px] border border-border bg-card shadow-[0_1px_3px_0_color-mix(in_srgb,var(--shell-shadow-soft)_65%,transparent)]";

export const STEP_GROUP_HEAD_CLASS =
  "flex flex-wrap items-center justify-between gap-x-3.5 gap-y-2.5 border-b border-border bg-[linear-gradient(180deg,var(--vibrant-table-head-start)_0%,var(--vibrant-table-head-end)_100%)] px-4 py-3";

export const STEP_TABLE_HEAD_CLASS =
  "grid grid-cols-[minmax(150px,1.1fr)_minmax(130px,0.85fr)_minmax(200px,1.45fr)_84px] items-center gap-3 border-b border-border bg-[var(--color-background-muted)] px-4 py-[9px] text-xs font-bold text-secondary max-[681px]:hidden";

export const STEP_TABLE_ROW_CLASS =
  "grid grid-cols-[minmax(150px,1.1fr)_minmax(130px,0.85fr)_minmax(200px,1.45fr)_84px] items-center gap-3 px-4 py-[11px] transition-colors duration-150 hover:bg-[var(--shell-hover-wash)] data-[pending=true]:bg-[color-mix(in_srgb,var(--ribbon-green-bg)_42%,var(--color-background-surface))] max-[681px]:grid-cols-[minmax(0,1fr)_minmax(0,auto)] max-[681px]:gap-x-2.5 max-[681px]:gap-y-2 max-[681px]:px-3 max-[681px]:py-2.5";

export const STEP_TONE_VARS: Record<StepStatusTone, string> = {
  default:
    "border-[var(--ribbon-neutral-border)] bg-[var(--ribbon-neutral-bg)] text-[var(--ribbon-neutral-ink)] [--sb-dot:var(--ribbon-neutral-dot)]",
  info: "border-[var(--ribbon-cyan-border)] bg-[var(--ribbon-cyan-bg)] text-[var(--ribbon-cyan-ink)] [--sb-dot:var(--ribbon-cyan-dot)]",
  primary:
    "border-[var(--ribbon-blue-border)] bg-[var(--ribbon-blue-bg)] text-[var(--ribbon-blue-ink)] [--sb-dot:var(--ribbon-blue-dot)]",
  warning:
    "border-[var(--ribbon-orange-border)] bg-[var(--ribbon-orange-bg)] text-[var(--ribbon-orange-ink)] [--sb-dot:var(--ribbon-orange-dot)]",
  success:
    "border-[var(--ribbon-green-border)] bg-[var(--ribbon-green-bg)] text-[var(--ribbon-green-ink)] [--sb-dot:var(--ribbon-green-dot)]",
  error:
    "border-[var(--ribbon-red-border)] bg-[var(--ribbon-red-bg)] text-[var(--ribbon-red-ink)] [--sb-dot:var(--ribbon-red-dot)]",
};

export function resolveConditionTone(conditionStatus?: string | null): StepStatusTone {
  const clean = String(conditionStatus ?? "").trim().toLowerCase();
  if (!clean) return "default";
  return CONDITION_TONE_MAP[clean] ?? "default";
}

export function resolveEvaluationTone(status?: string | number | null): StepStatusTone {
  const spec = resolveEvaluationStatus(status);
  return EVALUATION_TONE_MAP[spec.key] ?? "default";
}

export function resolveRoleEnumString(role: string | number | null | undefined): string {
  if (role === null || role === undefined) return "";
  const str = String(role).trim();
  if (!str) return "";
  const numeric = Number(str);
  if (Number.isInteger(numeric) && numeric in NUMERIC_ROLE_NAME_MAP) {
    return NUMERIC_ROLE_NAME_MAP[numeric];
  }
  return str;
}

export function resolveRoleDisplayLabel(
  role: string | number | null | undefined,
  roleName?: string | null,
): string {
  if (roleName?.trim()) return roleName.trim();
  const enumStr = resolveRoleEnumString(role);
  if (!enumStr) return "";
  return ROLE_LABEL_MAP[enumStr.toLowerCase()] ?? enumStr;
}

export function resolveConditionDisplayLabel(level: TemplateStatusOption): string {
  if (level.conditionStatusDisplayName?.trim()) return level.conditionStatusDisplayName.trim();
  if (level.conditionName?.trim()) return level.conditionName.trim();
  if (level.conditionStatus?.trim()) {
    return resolveConditionStatus(level.conditionStatus).label;
  }
  return (
    resolveRoleDisplayLabel(level.role, level.roleName) ||
    level.displayStatus?.trim() ||
    level.name?.trim() ||
    (level.id ? `Bước #${level.id}` : "")
  );
}

export function resolveStepDisplayLabel(
  statusName?: string | null,
  levelName?: string | null,
  status?: string | number | null,
): string {
  if (statusName?.trim()) return statusName.trim();
  if (levelName?.trim()) return levelName.trim();
  if (status === null || status === undefined || status === "") return "";
  const spec = resolveEvaluationStatus(status);
  return spec.key !== EvaluationStatus.Unknown ? spec.label : "";
}

export function resolveLevelStatusKey(level: TemplateStatusOption): string {
  if (level.stepStatus?.trim()) return level.stepStatus.trim();
  if (typeof level.status === "number" && level.status in NUMERIC_EVALUATION_STATUS_MAP) {
    return NUMERIC_EVALUATION_STATUS_MAP[level.status];
  }
  const spec = resolveEvaluationStatus(level.status);
  return spec.key !== EvaluationStatus.Unknown ? spec.key : String(level.status ?? "");
}
