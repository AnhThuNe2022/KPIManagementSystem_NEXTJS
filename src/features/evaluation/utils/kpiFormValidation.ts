import type { FormDefinitionDto, KPIEvaluationDto, KPIEvaluationItemDto } from "../types";
import {
  checkboxGroups,
  findTableCell,
  formFieldValue,
  isFieldRequired,
  parseStoredTableValue,
  safeJsonParse,
  sectionType,
  type TableConfig,
} from "./kpiFormParsers";

/** Nhắc người dùng tự chọn lại khi bản nháp cũ chứa các lựa chọn mâu thuẫn. */
export function checkboxConflictMessage(
  definitions: FormDefinitionDto[],
  evaluation: KPIEvaluationDto,
): string | null {
  for (const group of checkboxGroups(definitions)) {
    const checked = group.filter(
      (field) => String(formFieldValue(field, evaluation)).toLowerCase() === "true",
    );
    if (checked.length > 1) {
      return `Bạn đang chọn cả “${checked[0].label}” và “${checked[1].label}”. Vui lòng chỉ giữ một phương án.`;
    }
  }
  return null;
}

export function validateKpiEvaluation(
  definitions: FormDefinitionDto[],
  evaluation: KPIEvaluationDto,
  mode: "self" | "manager" = "self",
): string[] {
  const invalid = new Set<string>();

  for (const def of definitions) {
    for (const section of def.sections ?? []) {
      const kind = sectionType(section);
      if (kind === "work" || kind === "summary") continue;

      for (const field of section.fields ?? []) {
        if (field.isVisible === false) continue;
        const fieldType = (field.type ?? "").trim().toLowerCase();
        const value = formFieldValue(field, evaluation);

        if (fieldType === "table" || fieldType === "tablerepeat") {
          const config = safeJsonParse<TableConfig>(field.optionsString);
          const columns = config?.columns ?? [];
          const rows = config?.fields ?? [];
          const stored = parseStoredTableValue(value);
          const isRepeating = fieldType === "tablerepeat";
          const rowIds: Array<string | undefined> = isRepeating
            ? (() => {
                const distinct = Array.from(
                  new Set(stored.map((v) => v.rowId).filter((r): r is string => Boolean(r))),
                );
                return distinct.length > 0 ? distinct : ["__new__"];
              })()
            : [undefined];

          for (const rowId of rowIds) {
            const targetRows = isRepeating ? rows.slice(0, 1) : rows;
            for (const row of targetRows) {
              for (const col of columns) {
                const cell = row.cells?.[col.key];
                if (!cell?.required || !cell?.save) continue;
                const cellStored = findTableCell(stored, row.key, col.key, rowId);
                const cellVal = cellStored?.value ?? cell.value ?? "";
                const cellType = (cell.type ?? "").trim().toLowerCase();
                const isMissing =
                  cellType === "checkbox"
                    ? String(cellVal).toLowerCase() !== "true"
                    : !String(cellVal ?? "").trim();
                if (isMissing) {
                  invalid.add(`table:${field.id}:${row.key}:${col.key}:${rowId ?? ""}`);
                }
              }
            }
          }

          if (
            isFieldRequired(field) &&
            !stored.some((entry) => String(entry.value ?? "").trim() !== "")
          ) {
            invalid.add(`field:${field.id}:${field.key ?? ""}`);
          }
          continue;
        }

        if (fieldType === "label") continue;

        if (isFieldRequired(field)) {
          const isMissing =
            fieldType === "checkbox"
              ? !(value === true || String(value ?? "").toLowerCase() === "true")
              : value == null || !String(value).trim();
          if (isMissing) {
            invalid.add(`field:${field.id}:${field.key ?? ""}`);
          }
        }
      }
    }
  }

  if (mode === "manager") {
    for (const item of evaluation.items ?? []) {
      if (
        item.isRoleEdit === true &&
        (item.managerActualValue == null || item.managerActualValue < 1)
      ) {
        invalid.add(`manager-item:${item.id}`);
      }
    }
  } else {
    const byIndicator = new Map<number, KPIEvaluationItemDto[]>();
    for (const item of evaluation.items ?? []) {
      if (item.isRoleEditMyself !== true) continue;
      const list = byIndicator.get(item.kpiIndicatorId) ?? [];
      list.push(item);
      byIndicator.set(item.kpiIndicatorId, list);
    }
    for (const group of byIndicator.values()) {
      const allEmpty = group.every(
        (item) => item.actualValue == null || item.actualValue < 1,
      );
      if (allEmpty) {
        for (const item of group) {
          invalid.add(`item:${item.id}`);
        }
      }
    }
  }

  return Array.from(invalid);
}
