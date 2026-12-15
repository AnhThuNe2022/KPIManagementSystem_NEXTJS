export type EmployeeImportMode = "import" | "update-systemcode";

export type EmployeeImportAction =
  | "Create"
  | "Update"
  | "CreateAssignment"
  | "UpdateAssignment"
  | "Unknown";

export type EmployeeImportFilterMode =
  | "ALL"
  | "VALID"
  | "ERROR"
  | "Create"
  | "Update"
  | "CreateAssignment"
  | "UpdateAssignment";

export interface EmployeeImportPreviewItem {
  rowKey: string;
  rowNumber: number;
  action: EmployeeImportAction;
  actionLabel: string;
  systemCode: string;
  oldSystemCode: string;
  employeeCode: string;
  companyCode: string;
  fullName: string;
  jobTitle: string;
  jobPosition: string;
  departmentName: string;
  email: string;
  managerSystemCode: string;
  managerName: string;
  managerCompanyCode: string;
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface EmployeeImportPreviewResult {
  sessionId: string;
  items: EmployeeImportPreviewItem[];
  totalRows: number;
  validCount: number;
  invalidCount: number;
}

export interface EmployeeImportConfirmResult {
  message: string;
  successCount: number | null;
  failedCount: number | null;
  errors: string[];
}

export interface EmployeeImportModeMeta {
  id: EmployeeImportMode;
  tabLabel: string;
  pageTitle: string;
  previewTitle: string;
  actionLabel: string;
  description: string;
  confirmDescription: string;
  badgeTone: "green" | "blue" | "orange";
}

export const EMPLOYEE_IMPORT_MODE_META: Record<EmployeeImportMode, EmployeeImportModeMeta> = {
  import: {
    id: "import",
    tabLabel: "Import nhân viên",
    pageTitle: "Import & cập nhật nhân viên từ Excel",
    previewTitle: "Kết quả kiểm tra import nhân viên",
    actionLabel: "Import dữ liệu đã chọn",
    description:
      "Tải file Excel nhân sự: Mã HT mới sẽ tự tạo mới nhân viên, Mã HT đã tồn tại sẽ tự động cập nhật thông tin & kiêm nhiệm.",
    confirmDescription:
      "Hệ thống sẽ tạo mới (Mã HT mới) và cập nhật (Mã HT đã có) cho các dòng hợp lệ bạn đã chọn.",
    badgeTone: "green",
  },
  "update-systemcode": {
    id: "update-systemcode",
    tabLabel: "Cập nhật mã HT",
    pageTitle: "Cập nhật mã hệ thống (Mã HT)",
    previewTitle: "Kết quả kiểm tra cập nhật mã HT",
    actionLabel: "Cập nhật mã HT đã chọn",
    description:
      "Tải lên file Excel đối chiếu để gán hoặc cập nhật hàng loạt Mã hệ thống (Mã HT) cho nhân sự hiện hữu trong hệ thống.",
    confirmDescription:
      "Hệ thống sẽ cập nhật Mã hệ thống (Mã HT) cho các dòng hợp lệ bạn đã chọn.",
    badgeTone: "blue",
  },
};

export const EMPLOYEE_IMPORT_ACTION_META: Record<
  EmployeeImportAction,
  { label: string; shortLabel: string; tone: "green" | "blue" | "purple" | "orange" | "neutral" }
> = {
  Create: { label: "Tạo mới nhân viên", shortLabel: "Tạo mới NV", tone: "green" },
  Update: { label: "Cập nhật nhân viên", shortLabel: "Cập nhật NV", tone: "blue" },
  CreateAssignment: { label: "Tạo kiêm nhiệm", shortLabel: "Tạo kiêm nhiệm", tone: "purple" },
  UpdateAssignment: { label: "Cập nhật kiêm nhiệm", shortLabel: "CN kiêm nhiệm", tone: "orange" },
  Unknown: { label: "Khác", shortLabel: "Khác", tone: "neutral" },
};

export const EMPLOYEE_IMPORT_FILTER_OPTIONS: Array<{
  value: EmployeeImportFilterMode;
  label: string;
}> = [
  { value: "ALL", label: "Tất cả" },
  { value: "VALID", label: "Chỉ hợp lệ" },
  { value: "ERROR", label: "Chỉ lỗi" },
  { value: "Create", label: "Tạo mới nhân viên" },
  { value: "Update", label: "Cập nhật nhân viên" },
  { value: "CreateAssignment", label: "Tạo kiêm nhiệm" },
  { value: "UpdateAssignment", label: "Cập nhật kiêm nhiệm" },
];

export function parseImportModeParam(raw: string | null | undefined): EmployeeImportMode {
  const clean = (raw ?? "").trim().toLowerCase();
  if (
    clean === "update-systemcode" ||
    clean === "updatesystemcode" ||
    clean === "systemcode"
  ) {
    return "update-systemcode";
  }
  return "import";
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function pickString(record: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const val = record[key];
    if (typeof val === "string") {
      const trimmed = val.trim();
      if (trimmed) return trimmed;
    } else if (typeof val === "number" && Number.isFinite(val)) {
      return String(val);
    }
  }
  return "";
}

function pickNumber(record: Record<string, unknown>, keys: string[]): number | null {
  for (const key of keys) {
    const val = record[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string" && val.trim()) {
      const parsed = Number(val.trim());
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}

function pickBoolean(record: Record<string, unknown>, keys: string[]): boolean | null {
  for (const key of keys) {
    const val = record[key];
    if (typeof val === "boolean") return val;
    if (typeof val === "string") {
      const lower = val.trim().toLowerCase();
      if (lower === "true") return true;
      if (lower === "false") return false;
    }
  }
  return null;
}

function normalizeAction(rawAction: unknown, fallbackLabel: string): {
  action: EmployeeImportAction;
  label: string;
} {
  if (typeof rawAction === "string") {
    const clean = rawAction.trim();
    const lower = clean.toLowerCase();
    if (lower === "create" || lower === "0" || lower.includes("tạo mới")) {
      return { action: "Create", label: EMPLOYEE_IMPORT_ACTION_META.Create.label };
    }
    if (lower === "createassignment" || lower === "2" || lower.includes("tạo kiêm nhiệm")) {
      return {
        action: "CreateAssignment",
        label: EMPLOYEE_IMPORT_ACTION_META.CreateAssignment.label,
      };
    }
    if (lower === "updateassignment" || lower === "3" || lower.includes("cập nhật kiêm nhiệm")) {
      return {
        action: "UpdateAssignment",
        label: EMPLOYEE_IMPORT_ACTION_META.UpdateAssignment.label,
      };
    }
    if (lower === "update" || lower === "1" || lower.includes("cập nhật")) {
      return { action: "Update", label: EMPLOYEE_IMPORT_ACTION_META.Update.label };
    }
    if (clean) {
      return { action: "Unknown", label: clean };
    }
  }

  if (typeof rawAction === "number" && Number.isFinite(rawAction)) {
    const numericMap: Record<number, EmployeeImportAction> = {
      0: "Create",
      1: "Update",
      2: "CreateAssignment",
      3: "UpdateAssignment",
    };
    const matched = numericMap[rawAction];
    if (matched) {
      return { action: matched, label: fallbackLabel || EMPLOYEE_IMPORT_ACTION_META[matched].label };
    }
  }

  if (fallbackLabel) {
    const lower = fallbackLabel.toLowerCase();
    if (lower.includes("tạo kiêm nhiệm")) {
      return { action: "CreateAssignment", label: fallbackLabel };
    }
    if (lower.includes("cập nhật kiêm nhiệm")) {
      return { action: "UpdateAssignment", label: fallbackLabel };
    }
    if (lower.includes("tạo mới")) {
      return { action: "Create", label: fallbackLabel };
    }
    if (lower.includes("cập nhật")) {
      return { action: "Update", label: fallbackLabel };
    }
    return { action: "Unknown", label: fallbackLabel };
  }

  return { action: "Unknown", label: EMPLOYEE_IMPORT_ACTION_META.Unknown.label };
}

function extractErrors(record: Record<string, unknown>, isExplicitlyValid: boolean | null): string[] {
  const collected: string[] = [];
  const pushText = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    if (isExplicitlyValid === true && /^(hợp lệ|valid|ok|success)$/i.test(clean)) return;
    if (!collected.includes(clean)) collected.push(clean);
  };

  for (const key of ["errors", "Errors", "errorMessages", "ErrorMessages", "validationErrors", "ValidationErrors"]) {
    const val = record[key];
    if (Array.isArray(val)) {
      for (const entry of val) {
        if (typeof entry === "string") {
          pushText(entry);
        } else {
          const obj = asRecord(entry);
          if (obj) {
            pushText(pickString(obj, ["message", "Message", "error", "Error", "description", "Description"]));
          }
        }
      }
    } else if (typeof val === "string") {
      for (const part of val.split(/[;\n|]/)) {
        pushText(part);
      }
    }
  }

  for (const key of ["errorMessage", "ErrorMessage", "error", "Error", "message", "Message", "reason", "Reason"]) {
    const val = record[key];
    if (typeof val === "string") {
      for (const part of val.split(/[;\n]/)) {
        pushText(part);
      }
    }
  }

  return collected;
}

function extractWarnings(record: Record<string, unknown>): string[] {
  const collected: string[] = [];
  const pushText = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    if (!collected.includes(clean)) collected.push(clean);
  };

  for (const key of ["warnings", "Warnings", "warningMessages", "WarningMessages", "warning", "Warning"]) {
    const val = record[key];
    if (Array.isArray(val)) {
      for (const entry of val) {
        if (typeof entry === "string") {
          pushText(entry);
        } else {
          const obj = asRecord(entry);
          if (obj) {
            pushText(pickString(obj, ["message", "Message", "warning", "Warning", "description", "Description"]));
          }
        }
      }
    } else if (typeof val === "string") {
      for (const part of val.split(/[;\n|]/)) {
        pushText(part);
      }
    }
  }

  return collected;
}

function normalizePreviewItem(raw: unknown, index: number): EmployeeImportPreviewItem {
  const root = asRecord(raw) ?? {};
  // Support backends that wrap row fields in a nested `data` / `Data` / `employee` object
  const nested =
    asRecord(root.data) ??
    asRecord(root.Data) ??
    asRecord(root.employee) ??
    asRecord(root.Employee) ??
    asRecord(root.rowData) ??
    asRecord(root.RowData);
  const record: Record<string, unknown> = nested ? { ...nested, ...root } : root;

  const rowNumber =
    pickNumber(record, ["rowNumber", "RowNumber", "rowIndex", "RowIndex", "row", "Row", "lineNumber", "LineNumber", "stt", "STT"]) ??
    index + 2;

  const isExplicitlyValid = pickBoolean(record, ["isValid", "IsValid", "valid", "Valid"]);
  const errors = extractErrors(record, isExplicitlyValid);
  const warnings = extractWarnings(record);
  const isValid = isExplicitlyValid ?? errors.length === 0;

  const rawAction =
    record.action ??
    record.Action ??
    record.importAction ??
    record.ImportAction ??
    record.actionType ??
    record.ActionType ??
    record.type ??
    record.Type;
  const fallbackActionLabel = pickString(record, [
    "actionName",
    "ActionName",
    "actionLabel",
    "ActionLabel",
    "actionText",
    "ActionText",
    "importType",
    "ImportType",
  ]);
  const resolvedAction = normalizeAction(rawAction, fallbackActionLabel);

  return {
    rowKey: `${rowNumber}-${index}`,
    rowNumber,
    action: resolvedAction.action,
    actionLabel: resolvedAction.label,
    systemCode: pickString(record, [
      "systemCode",
      "SystemCode",
      "newSystemCode",
      "NewSystemCode",
      "sysCode",
      "SysCode",
      "codeSystem",
      "CodeSystem",
      "employeeSystemCode",
      "EmployeeSystemCode",
      "userSystemCode",
      "UserSystemCode",
      "hrCode",
      "HRCode",
      "maHT",
      "MaHT",
      "maHeThong",
      "MaHeThong",
    ]),
    oldSystemCode: pickString(record, [
      "oldSystemCode",
      "OldSystemCode",
      "currentSystemCode",
      "CurrentSystemCode",
    ]),
    employeeCode: pickString(record, [
      "employeeCode",
      "EmployeeCode",
      "userCode",
      "UserCode",
      "staffCode",
      "StaffCode",
      "userId",
      "UserId",
      "code",
      "Code",
    ]),
    companyCode: pickString(record, [
      "companyCode",
      "CompanyCode",
      "company",
      "Company",
      "companyShortName",
      "CompanyShortName",
    ]),
    fullName: pickString(record, [
      "fullName",
      "FullName",
      "employeeName",
      "EmployeeName",
      "name",
      "Name",
      "userName",
      "UserName",
    ]),
    jobTitle: pickString(record, ["jobTitle", "JobTitle", "title", "Title", "chucDanh"]),
    jobPosition: pickString(record, [
      "jobPosition",
      "JobPosition",
      "jobPositionName",
      "JobPositionName",
      "jobPositionGroup",
      "JobPositionGroup",
      "positionGroup",
      "PositionGroup",
      "jobGroup",
      "JobGroup",
      "jobGroupName",
      "JobGroupName",
    ]),
    departmentName: pickString(record, [
      "departmentName",
      "DepartmentName",
      "department",
      "Department",
      "deptName",
      "DeptName",
    ]),
    email: pickString(record, ["email", "Email", "companyEmail", "CompanyEmail"]),
    managerSystemCode: pickString(record, [
      "managerSystemCode",
      "ManagerSystemCode",
      "directManagerSystemCode",
      "DirectManagerSystemCode",
      "managerCode",
      "ManagerCode",
      "directManagerCode",
      "DirectManagerCode",
      "qlttSystemCode",
      "QLTTSystemCode",
    ]),
    managerName: pickString(record, [
      "managerName",
      "ManagerName",
      "directManagerName",
      "DirectManagerName",
      "directManager",
      "DirectManager",
      "qlttName",
      "QLTTName",
    ]),
    managerCompanyCode: pickString(record, [
      "managerCompany",
      "ManagerCompany",
      "managerCompanyCode",
      "ManagerCompanyCode",
      "directManagerCompanyCode",
      "DirectManagerCompanyCode",
      "qlttCompanyCode",
      "QLTTCompanyCode",
    ]),
    isValid,
    errors,
    warnings,
  };
}

export function normalizeImportValidateResult(raw: unknown): EmployeeImportPreviewResult {
  const root = asRecord(raw) ?? {};
  const sessionId = pickString(root, [
    "sessionId",
    "SessionId",
    "importSessionId",
    "ImportSessionId",
    "id",
    "Id",
  ]);

  const rawItemsCandidate =
    root.items ??
    root.Items ??
    root.rows ??
    root.Rows ??
    root.previewItems ??
    root.PreviewItems ??
    root.results ??
    root.Results ??
    (Array.isArray(raw) ? raw : []);

  const rawItems = Array.isArray(rawItemsCandidate) ? rawItemsCandidate : [];
  const items = rawItems.map((entry, idx) => normalizePreviewItem(entry, idx));

  const computedValid = items.filter((x) => x.isValid).length;
  const computedInvalid = items.length - computedValid;

  const totalRows = pickNumber(root, ["totalRows", "TotalRows", "total", "Total"]) ?? items.length;
  const validCount =
    pickNumber(root, ["validCount", "ValidCount", "totalValid", "TotalValid"]) ?? computedValid;
  const invalidCount =
    pickNumber(root, ["invalidCount", "InvalidCount", "errorCount", "ErrorCount", "totalError", "TotalError"]) ??
    computedInvalid;

  return {
    sessionId,
    items,
    totalRows,
    validCount,
    invalidCount,
  };
}

export function normalizeImportConfirmResult(
  raw: unknown,
  fallbackSelectedCount: number,
): EmployeeImportConfirmResult {
  if (typeof raw === "string" && raw.trim()) {
    return {
      message: raw.trim(),
      successCount: fallbackSelectedCount,
      failedCount: 0,
      errors: [],
    };
  }
  const root = asRecord(raw) ?? {};
  const successCount = pickNumber(root, [
    "successCount",
    "SuccessCount",
    "importedCount",
    "ImportedCount",
    "insertedCount",
    "InsertedCount",
    "updatedCount",
    "UpdatedCount",
    "processedCount",
    "ProcessedCount",
    "totalSuccess",
    "TotalSuccess",
  ]);
  const failedCount = pickNumber(root, [
    "failedCount",
    "FailedCount",
    "errorCount",
    "ErrorCount",
    "totalFailed",
    "TotalFailed",
  ]);
  const errors = extractErrors(root, null);
  const message =
    pickString(root, ["message", "Message", "detail", "Detail"]) ||
    `Đã xử lý thành công ${successCount ?? fallbackSelectedCount} dòng dữ liệu.`;

  return {
    message,
    successCount: successCount ?? fallbackSelectedCount,
    failedCount: failedCount ?? errors.length,
    errors,
  };
}

export function filterImportItems(
  items: EmployeeImportPreviewItem[],
  filterMode: EmployeeImportFilterMode,
  keyword: string,
): EmployeeImportPreviewItem[] {
  let base: EmployeeImportPreviewItem[];
  switch (filterMode) {
    case "VALID":
      base = items.filter((x) => x.isValid);
      break;
    case "ERROR":
      base = items.filter((x) => !x.isValid);
      break;
    case "Create":
      base = items.filter((x) => x.action === "Create" && x.isValid);
      break;
    case "Update":
      base = items.filter((x) => x.action === "Update");
      break;
    case "CreateAssignment":
      base = items.filter((x) => x.action === "CreateAssignment");
      break;
    case "UpdateAssignment":
      base = items.filter((x) => x.action === "UpdateAssignment");
      break;
    default:
      base = items;
      break;
  }

  const q = keyword.trim().toLowerCase();
  if (!q) return base;

  return base.filter((row) =>
    [
      String(row.rowNumber),
      row.actionLabel,
      row.systemCode,
      row.oldSystemCode,
      row.employeeCode,
      row.companyCode,
      row.fullName,
      row.jobTitle,
      row.jobPosition,
      row.departmentName,
      row.email,
      row.managerSystemCode,
      row.managerName,
      row.managerCompanyCode,
      ...row.errors,
      ...row.warnings,
    ]
      .join(" ")
      .toLowerCase()
      .includes(q),
  );
}
