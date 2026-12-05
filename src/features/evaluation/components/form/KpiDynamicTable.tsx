"use client";

import React, { useId, useMemo } from "react";
import { Plus, Trash2 } from "lucide-react";
import { AppButton, AppIconButton } from "@/components/ds";
import type { FormFieldDto } from "../../types";
import {
  findTableCell,
  mergeTableValues,
  parseStoredTableValue,
  safeJsonParse,
  type StoredTableValue,
  type TableConfig,
} from "../../utils/kpiFormParsers";

function createRowId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `row-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function KpiDynamicTable({
  field,
  rawValue,
  editable,
  invalidSet,
  onChange,
}: {
  field: FormFieldDto;
  rawValue: unknown;
  editable: boolean;
  invalidSet: Set<string>;
  onChange: (nextValues: StoredTableValue[], replace?: boolean) => void;
}) {
  const reactId = useId();
  const draftRowId = `draft-${reactId.replace(/:/g, "")}`;

  const config = useMemo(
    () => safeJsonParse<TableConfig>(field.optionsString),
    [field.optionsString],
  );
  const columns = config?.columns ?? [];
  const configuredRows = config?.fields ?? [];
  const values = useMemo(() => parseStoredTableValue(rawValue), [rawValue]);
  const isRepeating = field.type.trim().toLowerCase() === "tablerepeat";

  const persistedRowIds = useMemo(
    () => Array.from(new Set(values.map((entry) => entry.rowId).filter((r): r is string => Boolean(r)))),
    [values],
  );

  const rowIds = useMemo<Array<string | undefined>>(() => {
    if (!isRepeating) return [undefined];
    return persistedRowIds.length > 0 ? persistedRowIds : [draftRowId];
  }, [draftRowId, isRepeating, persistedRowIds]);

  if (!columns.length || !configuredRows.length) return null;

  const updateCell = (rowKey: string, colKey: string, nextVal: string, rowId?: string) => {
    const effectiveRowId = isRepeating ? rowId ?? draftRowId : null;
    const key = effectiveRowId ? `${effectiveRowId}_${rowKey}_${colKey}` : `${rowKey}_${colKey}`;
    onChange(mergeTableValues(values, [{ key, value: nextVal, rowId: effectiveRowId }]), false);
  };

  const buildBlankCellsForRow = (targetRowId: string): StoredTableValue[] => {
    const cells: StoredTableValue[] = [];
    for (const row of configuredRows.slice(0, 1)) {
      for (const col of columns) {
        cells.push({
          key: `${targetRowId}_${row.key}_${col.key}`,
          value: "",
          rowId: targetRowId,
        });
      }
    }
    return cells;
  };

  const handleAddRow = () => {
    const newRowId = createRowId();
    const initialCells =
      persistedRowIds.length === 0
        ? [...buildBlankCellsForRow(draftRowId), ...buildBlankCellsForRow(newRowId)]
        : buildBlankCellsForRow(newRowId);
    onChange(mergeTableValues(values, initialCells), false);
  };

  const handleDeleteRow = (rowId: string) => {
    const next = values.filter((entry) => entry.rowId !== rowId);
    onChange(next, true);
  };

  const fieldInvalid = invalidSet.has(`field:${field.id}:${field.key ?? ""}`);
  const gridCols = isRepeating
    ? `repeat(${columns.length}, minmax(160px, 1fr)) 48px`
    : `repeat(${columns.length}, minmax(160px, 1fr))`;

  return (
    <div
      tabIndex={fieldInvalid ? -1 : undefined}
      className={`flex flex-col gap-2 ${fieldInvalid ? "ds-eval-invalid rounded-lg p-3" : ""}`}
    >
      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <div role="table" className="min-w-[560px] text-sm">
          <div role="rowgroup">
            <div
              role="row"
              className="ds-eval-matrix-head grid items-center border-b border-border text-left text-xs font-semibold"
              style={{ gridTemplateColumns: gridCols }}
            >
              {columns.map((col) => (
                <div key={col.key} role="columnheader" className="px-3 py-2.5">
                  {col.label}
                </div>
              ))}
              {isRepeating ? (
                <div role="columnheader" className="px-2 py-2.5 text-center">
                  <span className="sr-only">Thao tác</span>
                </div>
              ) : null}
            </div>
          </div>

          <div role="rowgroup" className="divide-y divide-border">
            {rowIds.map((rowId, rIdx) => {
              const rowsToRender = isRepeating ? configuredRows.slice(0, 1) : configuredRows;
              const rowHasStoredValues = Boolean(
                rowId && values.some((entry) => entry.rowId === rowId),
              );
              const validationRowKey = persistedRowIds.length === 0 ? "__new__" : rowId ?? "";

              return rowsToRender.map((row) => (
                <div
                  key={`${rowId ?? "static"}-${row.key}-${rIdx}`}
                  role="row"
                  className="grid items-center"
                  style={{ gridTemplateColumns: gridCols }}
                >
                  {columns.map((col) => {
                    const cell = row.cells?.[col.key];
                    const canEditCell = editable && Boolean(cell?.save);
                    const storedCell = findTableCell(values, row.key, col.key, rowId);
                    const cellValue = storedCell?.value ?? cell?.value ?? "";
                    const cellType = (cell?.type ?? "text").trim().toLowerCase();
                    const cellInvalid =
                      invalidSet.has(`table:${field.id}:${row.key}:${col.key}:${rowId ?? ""}`) ||
                      invalidSet.has(`table:${field.id}:${row.key}:${col.key}:${validationRowKey}`);

                    return (
                      <div key={col.key} role="cell" className="min-w-40 px-2 py-2">
                        {cellType === "checkbox" ? (
                          <div className="flex items-center px-1">
                            <input
                              type="checkbox"
                              aria-label={col.label}
                              checked={cellValue === "true"}
                              disabled={!canEditCell}
                              aria-invalid={cellInvalid || undefined}
                              onChange={(e) =>
                                updateCell(
                                  row.key,
                                  col.key,
                                  e.target.checked ? "true" : "false",
                                  rowId,
                                )
                              }
                              className={`h-4 w-4 accent-accent ${cellInvalid ? "ds-eval-invalid" : ""}`}
                            />
                          </div>
                        ) : cellType === "radio" || cellType === "select" ? (
                          <select
                            aria-label={col.label}
                            value={cellValue}
                            disabled={!canEditCell}
                            required={cell?.required}
                            aria-invalid={cellInvalid || undefined}
                            onChange={(e) => updateCell(row.key, col.key, e.target.value, rowId)}
                            className={`ds-eval-input ${cellInvalid ? "ds-eval-invalid" : ""}`}
                          >
                            <option value="">Chọn…</option>
                            {(cell?.options ?? []).map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : cellType === "textarea" || cellType === "textbox" ? (
                          <textarea
                            aria-label={col.label}
                            rows={2}
                            value={cellValue}
                            disabled={!canEditCell}
                            required={cell?.required}
                            aria-invalid={cellInvalid || undefined}
                            onChange={(e) => updateCell(row.key, col.key, e.target.value, rowId)}
                            className={`ds-eval-input resize-y ${cellInvalid ? "ds-eval-invalid" : ""}`}
                          />
                        ) : cellType === "number" ||
                          cellType === "numeric" ||
                          cellType === "currency" ? (
                          <input
                            aria-label={col.label}
                            type="number"
                            step="any"
                            value={cellValue}
                            disabled={!canEditCell}
                            required={cell?.required}
                            aria-invalid={cellInvalid || undefined}
                            onChange={(e) => updateCell(row.key, col.key, e.target.value, rowId)}
                            className={`ds-eval-input tabular-nums ${cellInvalid ? "ds-eval-invalid" : ""}`}
                          />
                        ) : cellType === "date" ? (
                          <input
                            aria-label={col.label}
                            type="date"
                            value={cellValue}
                            disabled={!canEditCell}
                            required={cell?.required}
                            aria-invalid={cellInvalid || undefined}
                            onChange={(e) => updateCell(row.key, col.key, e.target.value, rowId)}
                            className={`ds-eval-input ${cellInvalid ? "ds-eval-invalid" : ""}`}
                          />
                        ) : (
                          <input
                            aria-label={col.label}
                            type="text"
                            value={cellValue}
                            disabled={!canEditCell}
                            required={cell?.required}
                            aria-invalid={cellInvalid || undefined}
                            onChange={(e) => updateCell(row.key, col.key, e.target.value, rowId)}
                            className={`ds-eval-input ${cellInvalid ? "ds-eval-invalid" : ""}`}
                          />
                        )}
                      </div>
                    );
                  })}

                  {isRepeating ? (
                    <div role="cell" className="flex items-center justify-center px-2 py-2">
                      <AppIconButton
                        icon={<Trash2 className="h-3.5 w-3.5 text-error" />}
                        label="Xóa dòng"
                        variant="ghost"
                        size="sm"
                        isDisabled={!editable || !rowId || !rowHasStoredValues}
                        onClick={() => {
                          if (rowId && rowHasStoredValues) handleDeleteRow(rowId);
                        }}
                      />
                    </div>
                  ) : null}
                </div>
              ));
            })}
          </div>
        </div>
      </div>

      {isRepeating ? (
        <div className="flex justify-start">
          <AppButton
            label="Thêm dòng"
            variant="secondary"
            size="sm"
            icon={<Plus className="h-3.5 w-3.5" />}
            isDisabled={!editable}
            onClick={handleAddRow}
          />
        </div>
      ) : null}
    </div>
  );
}
