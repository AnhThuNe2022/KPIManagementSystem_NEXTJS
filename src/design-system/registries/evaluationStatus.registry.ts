import type { AstryxBadgeVariant } from "./activeStatus.registry";

/**
 * Các hằng số trạng thái còn dùng trực tiếp trong logic nghiệp vụ FE:
 * - DirectManagerReviewing: payload lọc kỳ ở POST /kpi-evaluation-periods/get-all
 * - Drafted, Rejected: kiểm tra phiếu còn được sửa (isEditableEvaluationStatus)
 * - Unknown, Drafted, Rejected, Over: lọc bước không khởi tạo ở InitEvaluationStepsDialog
 * - SentHR, CompileHRList, Over: phân nhóm Hoàn tất (group = "done")
 * Nhãn hiển thị tiếng Việt do BE trả về qua `displayStatus` và `/api/status/options`.
 */
export enum EvaluationStatus {
  Unknown = "Unknown",
  Drafted = "Drafted",
  DirectManagerReviewing = "DirectManagerReviewing",
  Rejected = "Rejected",
  SentHR = "SentHR",
  CompileHRList = "CompileHRList",
  Over = "Over",
}

export type EvaluationStatusKey = string;
export type EvaluationStatusGroup = "waiting" | "done" | "rejected" | "other";

export interface EvaluationStatusSpec {
  key: EvaluationStatusKey;
  label: string;
  shortLabel: string;
  badgeVariant: AstryxBadgeVariant;
  group: EvaluationStatusGroup;
  isReviewingStep: boolean;
}

/** Ánh xạ mã số (0..22) từ BE TemplateLevel/get-all-status sang tên trạng thái chuẩn. */
export const NUMERIC_EVALUATION_STATUS_MAP: Record<number, string> = {
  0: EvaluationStatus.Unknown,
  1: EvaluationStatus.Drafted,
  2: "Submitted",
  3: EvaluationStatus.DirectManagerReviewing,
  4: "ManagerMidReviewing",
  5: "HRReviewing",
  6: "ManagerSeniorReviewing",
  7: "ChairManReviewing",
  8: EvaluationStatus.Rejected,
  9: EvaluationStatus.SentHR,
  10: EvaluationStatus.CompileHRList,
  11: "DirectorReviewCompileHRList",
  12: "CompileChiefOfStaffList",
  13: "ChairManReviewCompile",
  14: "DepartmentHeadReviewing",
  15: "DirectorReviewing",
  16: "Imported",
  17: "DeputyDirector",
  18: "DepartmentDirector",
  19: "HRContractReviewing",
  20: "HRDepartmentReviewing",
  21: EvaluationStatus.Over,
  22: "VerticalManagerReviewing",
};

/** Status IDs excluded in Change Status modal per legacy business rule (Drafted = 1, SentHR = 9). */
export const CHANGE_STATUS_EXCLUDED_IDS = new Set<number>([1, 9]);

const DONE_KEYS = new Set(["senthr", "compilehrlist", "over", "approved"]);
const REJECTED_KEYS = new Set(["rejected"]);
const OTHER_KEYS = new Set(["unknown", "drafted", "imported", "changestatus"]);
const ORANGE_KEYS = new Set([
  "directmanagerreviewing",
  "managermidreviewing",
  "departmentheadreviewing",
  "pending",
]);
const CYAN_KEYS = new Set([
  "hrreviewing",
  "hrcontractreviewing",
  "hrdepartmentreviewing",
  "compilechiefofstafflist",
]);
const EXTRA_REVIEWING_KEYS = new Set([
  "deputydirector",
  "departmentdirector",
  "directorreviewcompilehrlist",
  "chairmanreviewcompile",
  "pending",
]);

/** Nhãn tối giản cho các trạng thái hành động hệ thống khi không có `displayStatus`. */
const SYSTEM_FALLBACK_LABELS: Record<string, string> = {
  unknown: "Không xác định",
  rejected: "Bị từ chối",
  approved: "Đã duyệt",
  pending: "Đang chờ phê duyệt",
  changestatus: "Chuyển trạng thái",
};

const CANONICAL_KEY_BY_LOWER = new Map<string, string>([
  ...Object.values(NUMERIC_EVALUATION_STATUS_MAP).map((key) => [key.toLowerCase(), key] as const),
  ["approved", "Approved"],
  ["pending", "Pending"],
  ["changestatus", "ChangeStatus"],
]);

function buildSingleSpec(rawKey: string, fallbackLabel?: string): EvaluationStatusSpec {
  const lower = rawKey.toLowerCase();
  const canonical = CANONICAL_KEY_BY_LOWER.get(lower);
  const label = fallbackLabel?.trim() || SYSTEM_FALLBACK_LABELS[lower] || canonical || rawKey;

  if (REJECTED_KEYS.has(lower)) {
    return {
      key: canonical ?? EvaluationStatus.Rejected,
      label,
      shortLabel: label,
      badgeVariant: "red",
      group: "rejected",
      isReviewingStep: false,
    };
  }
  if (DONE_KEYS.has(lower)) {
    return {
      key: canonical ?? rawKey,
      label,
      shortLabel: label,
      badgeVariant: lower === "senthr" ? "teal" : "green",
      group: "done",
      isReviewingStep: false,
    };
  }
  if (OTHER_KEYS.has(lower)) {
    return {
      key: canonical ?? EvaluationStatus.Unknown,
      label,
      shortLabel: label,
      badgeVariant: "neutral",
      group: "other",
      isReviewingStep: false,
    };
  }
  if (!canonical && !/reviewing$/i.test(lower)) {
    return {
      key: EvaluationStatus.Unknown,
      label,
      shortLabel: label,
      badgeVariant: "neutral",
      group: "other",
      isReviewingStep: false,
    };
  }
  const badgeVariant: AstryxBadgeVariant = ORANGE_KEYS.has(lower)
    ? "orange"
    : CYAN_KEYS.has(lower)
      ? "cyan"
      : "blue";
  const isReviewingStep = /reviewing$/i.test(lower) || EXTRA_REVIEWING_KEYS.has(lower);
  return {
    key: canonical ?? rawKey,
    label,
    shortLabel: label,
    badgeVariant,
    group: "waiting",
    isReviewingStep,
  };
}

export function resolveEvaluationStatus(
  status: string | number | null | undefined,
  options?: { isRejected?: boolean; fallbackLabel?: string },
): EvaluationStatusSpec {
  if (options?.isRejected) {
    return buildSingleSpec(EvaluationStatus.Rejected, options.fallbackLabel);
  }
  if (typeof status === "number") {
    const key = NUMERIC_EVALUATION_STATUS_MAP[status] ?? EvaluationStatus.Unknown;
    return buildSingleSpec(key, options?.fallbackLabel);
  }
  const raw = String(status ?? "").trim();
  if (!raw) {
    return buildSingleSpec(EvaluationStatus.Unknown, options?.fallbackLabel);
  }
  if (raw.includes(";")) {
    const parts = splitEvaluationStatuses(raw);
    if (parts.length > 0) {
      const specs = parts.map((part) => resolveEvaluationStatus(part));
      const first = specs[0];
      return {
        ...first,
        label: options?.fallbackLabel?.trim() || specs.map((spec) => spec.label).join(" và "),
        shortLabel: options?.fallbackLabel?.trim() || specs.map((spec) => spec.shortLabel).join(" / "),
        group: specs.some((spec) => spec.group === "other")
          ? "other"
          : specs.some((spec) => spec.group === "rejected")
            ? "rejected"
            : specs.every((spec) => spec.group === "done")
              ? "done"
              : "waiting",
        isReviewingStep: specs.some((spec) => spec.isReviewingStep),
      };
    }
  }
  const numeric = Number(raw);
  if (Number.isInteger(numeric) && numeric in NUMERIC_EVALUATION_STATUS_MAP) {
    return buildSingleSpec(NUMERIC_EVALUATION_STATUS_MAP[numeric], options?.fallbackLabel);
  }
  return buildSingleSpec(raw, options?.fallbackLabel);
}

export function splitEvaluationStatuses(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean);
}

export function resolveEvaluationStatuses(
  status: string | number | null | undefined,
): EvaluationStatusSpec[] {
  if (typeof status === "number") {
    return [resolveEvaluationStatus(status)];
  }
  const parts = splitEvaluationStatuses(status);
  if (parts.length === 0) {
    return [buildSingleSpec(EvaluationStatus.Unknown)];
  }
  return parts.map((part) => resolveEvaluationStatus(part));
}

export function resolveEvaluationStatusGroup(
  status: string | number | null | undefined,
): EvaluationStatusGroup {
  const specs = resolveEvaluationStatuses(status);
  if (specs.length === 0 || specs.some((spec) => spec.group === "other")) {
    return "other";
  }
  if (specs.some((spec) => spec.group === "rejected")) {
    return "rejected";
  }
  if (specs.every((spec) => spec.group === "done")) {
    return "done";
  }
  return "waiting";
}

export function isEditableEvaluationStatus(status: string | number | null | undefined): boolean {
  const specs = resolveEvaluationStatuses(status);
  return (
    specs.length === 1 &&
    (specs[0].key === EvaluationStatus.Drafted || specs[0].key === EvaluationStatus.Rejected)
  );
}
