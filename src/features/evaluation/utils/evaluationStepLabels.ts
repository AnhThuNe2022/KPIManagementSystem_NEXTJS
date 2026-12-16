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
  if (level.conditionName?.trim()) return level.conditionName.trim();
  if (level.conditionStatus?.trim()) {
    return resolveConditionStatus(level.conditionStatus).label;
  }
  return (
    resolveRoleDisplayLabel(level.role, level.roleName) ||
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
