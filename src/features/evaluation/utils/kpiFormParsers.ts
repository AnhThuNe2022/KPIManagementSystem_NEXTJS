import { normalizeVietnamese } from "@/lib/format/formatters";
import type {
  FormDefinitionDto,
  FormFieldDto,
  FormFieldOption,
  FormSectionDto,
  KPIEvaluationDto,
  RepeatOption,
  ReviewerFieldValue,
} from "../types";

export type SectionKind = "normal" | "work" | "summary" | "completion";

export interface TableCellConfig {
  type?: string;
  value?: string | null;
  save?: boolean;
  required?: boolean;
  options?: FormFieldOption[];
}

export interface TableRowConfig {
  key: string;
  cells: Record<string, TableCellConfig>;
}

export interface TableColumnConfig {
  key: string;
  label: string;
}

export interface TableConfig {
  columns?: TableColumnConfig[];
  fields?: TableRowConfig[];
}

export interface StoredTableValue {
  key: string;
  value: string | null;
  rowId: string | null;
}

export function safeJsonParse<T>(raw: unknown): T | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function sectionType(section: FormSectionDto): SectionKind {
  const rawType = String(section.type ?? "").trim().toLowerCase();
  if (rawType === "4" || rawType.includes("evaluation_work_temp")) return "completion";
  if (rawType === "2" || rawType.includes("evaluation_work")) return "work";
  if (rawType === "3" || rawType.includes("evaluation_results_summary")) return "summary";

  if (normalizeVietnamese(section.title).includes("danh gia ti le hoan thanh")) {
    return "completion";
  }
  return "normal";
}

export function isTableField(field: FormFieldDto): boolean {
  const pt = (field.parentType ?? "").trim().toLowerCase();
  return pt === "table" || pt === "tablerepeat";
}

export function fieldStorageKey(field: FormFieldDto): string {
  return (isTableField(field) ? field.parentKey : field.key)?.trim() ?? "";
}

export function isFieldRequired(field: FormFieldDto): boolean {
  return field.required === true || field.isRequired === true;
}

/** Chỉ ghép các ô chọn độc lập có cùng nhóm trong cùng phần được phép sửa. */
export function checkboxGroups(definitions: FormDefinitionDto[]): FormFieldDto[][] {
  const result: FormFieldDto[][] = [];
  for (const def of definitions) {
    for (const section of def.sections ?? []) {
      const groups = new Map<string, FormFieldDto[]>();
      for (const field of section.fields ?? []) {
        const group = field.selectionGroup?.trim();
        if (!group || field.isVisible === false || field.type?.trim().toLowerCase() !== "checkbox") continue;
        if (!fieldStorageKey(field) || isTableField(field) || isRepeatField(field)) continue;
        const choices = groups.get(group);
        if (choices) choices.push(field);
        else groups.set(group, [field]);
      }
      for (const choices of groups.values()) {
        if (choices.length > 1) result.push(choices);
      }
    }
  }
  return result;
}

export function isRepeatField(field: FormFieldDto): boolean {
  if (!field.reviewerFieldValue) return false;
  const parsed = safeJsonParse<RepeatOption>(field.optionsString);
  return parsed?.repeat?.enabled === true;
}

export function parseReviewers(raw: unknown): ReviewerFieldValue[] {
  const arr = Array.isArray(raw) ? raw : safeJsonParse<unknown[]>(raw);
  if (!Array.isArray(arr)) return [];
  const list: ReviewerFieldValue[] = [];
  for (const item of arr) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const stepId = Number(rec.stepId ?? rec.StepId);
    if (!Number.isFinite(stepId)) continue;
    list.push({
      stepId,
      userOrganizationId: Number(rec.userOrganizationId ?? rec.UserOrganizationId ?? 0),
      userOrganizationName: String(rec.userOrganizationName ?? rec.UserOrganizationName ?? ""),
      companyId: Number(rec.companyId ?? rec.CompanyId ?? 0),
      companyName:
        rec.companyName != null
          ? String(rec.companyName)
          : rec.CompanyName != null
            ? String(rec.CompanyName)
            : null,
      value: rec.value !== undefined ? rec.value : rec.Value,
    });
  }
  return list;
}

export function parseStoredTableValue(raw: unknown): StoredTableValue[] {
  const arr = Array.isArray(raw) ? raw : safeJsonParse<unknown[]>(raw);
  if (!Array.isArray(arr)) return [];
  const out: StoredTableValue[] = [];
  for (const entry of arr) {
    if (!entry || typeof entry !== "object") continue;
    const rec = entry as Record<string, unknown>;
    const key = String(rec.key ?? rec.Key ?? "").trim();
    if (!key) continue;
    const rawVal = rec.value !== undefined ? rec.value : rec.Value;
    const rawRowId = rec.rowId !== undefined ? rec.rowId : rec.RowId;
    out.push({
      key,
      value: rawVal == null ? null : String(rawVal),
      rowId: rawRowId == null || String(rawRowId).trim() === "" ? null : String(rawRowId),
    });
  }
  return out;
}

export function mergeTableValues(
  base: StoredTableValue[],
  incoming: StoredTableValue[],
): StoredTableValue[] {
  const map = new Map<string, StoredTableValue>();
  for (const item of base) {
    map.set(`${item.rowId ?? ""}::${item.key}`, item);
  }
  for (const item of incoming) {
    map.set(`${item.rowId ?? ""}::${item.key}`, item);
  }
  return Array.from(map.values());
}

export function findTableCell(
  values: StoredTableValue[],
  rowKey: string,
  columnKey: string,
  rowId?: string,
): StoredTableValue | undefined {
  const scopedKey = rowId ? `${rowId}_${rowKey}_${columnKey}` : `${rowKey}_${columnKey}`;
  const plainKey = `${rowKey}_${columnKey}`;
  const exact = values.find(
    (entry) =>
      entry.key === scopedKey && (rowId ? entry.rowId === rowId : !entry.rowId),
  );
  if (exact) return exact;
  return values.find(
    (entry) =>
      entry.key === plainKey && (rowId ? entry.rowId === rowId : !entry.rowId),
  );
}

export function formFieldValue(field: FormFieldDto, evaluation: KPIEvaluationDto): unknown {
  const key = fieldStorageKey(field);
  if (key && evaluation.extraData && Object.prototype.hasOwnProperty.call(evaluation.extraData, key)) {
    const stored = evaluation.extraData[key];
    if (isRepeatField(field) && field.reviewerFieldValue) {
      const ctx = field.reviewerFieldValue;
      const tableField = isTableField(field);
      const reviewers = parseReviewers(stored);
      const match = reviewers.find(
        (entry) =>
          entry.stepId === ctx.stepId &&
          (!tableField ||
            !ctx.userOrganizationId ||
            entry.userOrganizationId === ctx.userOrganizationId),
      );
      return match?.value ?? "";
    }
    return stored;
  }
  return field.value ?? "";
}

export function extractReviewComment(
  extraData: Record<string, unknown> | null | undefined,
): string | null {
  if (!extraData) return null;
  for (const [key, val] of Object.entries(extraData)) {
    const lower = key.trim().toLowerCase();
    if (lower === "managersenior_comments" || lower === "comment") {
      if (val != null && String(val).trim()) return String(val).trim();
    }
  }
  return null;
}
