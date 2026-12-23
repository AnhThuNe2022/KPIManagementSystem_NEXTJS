"use client";

import React, { useEffect, useId, useMemo, useRef } from "react";
import { Plus, Trash2 } from "lucide-react";
import { AppButton, AppIconButton, DragScrollArea } from "@/components/ds";
import type { FormFieldDto } from "../../types";
import {
  findTableCell,
  mergeTableValues,
  parseStoredTableValue,
  safeJsonParse,
  type StoredTableValue,
  type TableColumnConfig,
  type TableConfig,
  type TableRowConfig,
} from "../../utils/kpiFormParsers";

function createRowId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `row-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function AutoGrowTextarea({
  ariaLabel,
  value,
  placeholder,
  required,
  invalid,
  onChange,
}: {
  ariaLabel: string;
  value: string;
  placeholder?: string;
  required?: boolean;
  invalid: boolean;
  onChange: (next: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const syncHeight = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(40, el.scrollHeight)}px`;
  };

  useEffect(() => {
    syncHeight();
  }, [value]);

  return (
    <textarea
      ref={ref}
      aria-label={ariaLabel}
      rows={1}
      value={value}
      placeholder={placeholder}
      required={required}
      aria-invalid={invalid || undefined}
      onInput={syncHeight}
      onChange={(e) => onChange(e.target.value)}
      className={`ds-eval-input resize-y ${invalid ? "ds-eval-invalid" : ""}`}
    />
  );
}

function computeTableLayout(
  columns: TableColumnConfig[],
  configuredRows: TableRowConfig[],
  isRepeating: boolean,
): { gridCols: string; minTableWidth: number } {
  const tracks: string[] = [];
  let totalMinPx = 0;

  for (const col of columns) {
    const cells = configuredRows
      .map((row) => row.cells?.[col.key])
      .filter((cell): cell is NonNullable<typeof cell> => Boolean(cell));
    const hasSave = cells.some((cell) => Boolean(cell.save));
    const dominantType = (cells[0]?.type ?? "text").trim().toLowerCase();

    let minPx = 190;
    let track = "minmax(190px, 1.5fr)";

    if (dominantType === "checkbox") {
      minPx = 96;
      track = "minmax(96px, 0.45fr)";
    } else if (
      dominantType === "number" ||
      dominantType === "numeric" ||
      dominantType === "currency"
    ) {
      minPx = 128;
      track = "minmax(128px, 0.75fr)";
    } else if (dominantType === "date") {
      minPx = 156;
      track = "minmax(156px, 0.9fr)";
    } else if (dominantType === "select" || dominantType === "radio") {
      const maxOptLen = Math.max(
        col.label.length,
        ...cells.flatMap((cell) => (cell.options ?? []).map((opt) => opt.label.length)),
      );
      if (maxOptLen > 32) {
        minPx = 230;
        track = "minmax(230px, 1.2fr)";
      } else {
        minPx = 200;
        track = "minmax(200px, 0.95fr)";
      }
    } else if (dominantType === "textarea" || dominantType === "textbox" || !hasSave) {
      minPx = 240;
      track = "minmax(240px, 2.2fr)";
    }

    tracks.push(track);
    totalMinPx += minPx;
  }

  if (isRepeating) {
    tracks.push("48px");
    totalMinPx += 48;
  }

  return {
    gridCols: tracks.join(" "),
    minTableWidth: Math.max(520, totalMinPx),
  };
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
  const { gridCols, minTableWidth } = computeTableLayout(columns, configuredRows, isRepeating);

  const isCompactMobileCellType = (cellType: string) =>
    cellType === "number" ||
    cellType === "numeric" ||
    cellType === "currency" ||
    cellType === "date" ||
    cellType === "checkbox";

  const isStaticCriteriaTwoCol =
    !isRepeating &&
    columns.length === 2 &&
    configuredRows.every((r) => !r.cells?.[columns[0].key]?.save);

  const renderCellControl = (
    row: TableRowConfig,
    col: TableColumnConfig,
    rowId: string | undefined,
    validationRowKey: string,
    compactReadonlyChip = false,
  ) => {
    const cell = row.cells?.[col.key];
    const canEditCell = editable && Boolean(cell?.save);
    const storedCell = findTableCell(values, row.key, col.key, rowId);
    const cellValue = storedCell?.value ?? cell?.value ?? "";
    const cellType = (cell?.type ?? "text").trim().toLowerCase();
    const cellInvalid =
      invalidSet.has(`table:${field.id}:${row.key}:${col.key}:${rowId ?? ""}`) ||
      invalidSet.has(`table:${field.id}:${row.key}:${col.key}:${validationRowKey}`);
    const readonlyDisplay =
      cellType === "select" || cellType === "radio"
        ? (cell?.options ?? []).find((opt) => opt.value === cellValue)?.label ?? cellValue
        : cellValue;

    if (cellType === "checkbox") {
      return (
        <div className="flex min-h-[40px] items-center px-1">
          <input
            type="checkbox"
            aria-label={col.label}
            checked={cellValue === "true"}
            disabled={!canEditCell}
            aria-invalid={cellInvalid || undefined}
            onChange={(e) =>
              updateCell(row.key, col.key, e.target.checked ? "true" : "false", rowId)
            }
            className={`h-4 w-4 accent-accent ${cellInvalid ? "ds-eval-invalid" : ""}`}
          />
        </div>
      );
    }

    if (!canEditCell) {
      if (cell?.save) {
        return (
          <div
            className={
              compactReadonlyChip
                ? "inline-flex min-h-[32px] items-center justify-center rounded-lg border border-[var(--eval-field-border)] bg-[var(--eval-readonly-bg)] px-2.5 py-1 text-center text-xs font-semibold text-primary"
                : "flex min-h-[40px] w-full items-center whitespace-pre-wrap break-words rounded-lg border border-[var(--eval-field-border)] bg-[var(--eval-readonly-bg)] px-3 py-2 text-sm font-medium leading-snug text-primary"
            }
          >
            {readonlyDisplay ? (
              readonlyDisplay
            ) : (
              <span className="font-normal text-secondary">—</span>
            )}
          </div>
        );
      }
      return (
        <div className="flex min-h-[32px] items-center py-0.5 text-sm font-medium leading-snug text-primary whitespace-pre-wrap break-words md:min-h-[40px] md:py-1">
          {readonlyDisplay ? (
            readonlyDisplay
          ) : (
            <span className="font-normal text-secondary">—</span>
          )}
        </div>
      );
    }

    if (cellType === "radio" || cellType === "select") {
      return (
        <select
          aria-label={col.label}
          value={cellValue}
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
      );
    }

    if (cellType === "textarea" || cellType === "textbox") {
      return (
        <AutoGrowTextarea
          ariaLabel={col.label}
          value={cellValue}
          placeholder={`Nhập ${col.label.toLowerCase()}…`}
          required={cell?.required}
          invalid={cellInvalid}
          onChange={(next) => updateCell(row.key, col.key, next, rowId)}
        />
      );
    }

    if (cellType === "number" || cellType === "numeric" || cellType === "currency") {
      return (
        <input
          aria-label={col.label}
          type="number"
          step="any"
          value={cellValue}
          placeholder="0"
          required={cell?.required}
          aria-invalid={cellInvalid || undefined}
          onChange={(e) => updateCell(row.key, col.key, e.target.value, rowId)}
          className={`ds-eval-input tabular-nums ${cellInvalid ? "ds-eval-invalid" : ""}`}
        />
      );
    }

    if (cellType === "date") {
      return (
        <input
          aria-label={col.label}
          type="date"
          value={cellValue}
          required={cell?.required}
          aria-invalid={cellInvalid || undefined}
          onChange={(e) => updateCell(row.key, col.key, e.target.value, rowId)}
          className={`ds-eval-input ${cellInvalid ? "ds-eval-invalid" : ""}`}
        />
      );
    }

    return (
      <input
        aria-label={col.label}
        type="text"
        value={cellValue}
        placeholder={`Nhập ${col.label.toLowerCase()}…`}
        required={cell?.required}
        aria-invalid={cellInvalid || undefined}
        onChange={(e) => updateCell(row.key, col.key, e.target.value, rowId)}
        className={`ds-eval-input ${cellInvalid ? "ds-eval-invalid" : ""}`}
      />
    );
  };

  return (
    <div
      tabIndex={fieldInvalid ? -1 : undefined}
      className={`flex flex-col gap-2 ${fieldInvalid ? "ds-eval-invalid rounded-lg p-3" : ""}`}
    >
      {/* Mobile stacked / compact layout — không cần kéo ngang */}
      <div className="md:hidden">
        {isStaticCriteriaTwoCol ? (
          <div className="overflow-hidden rounded-lg border border-border bg-surface divide-y divide-border">
            <div className="flex items-center justify-between gap-2 border-b-2 border-[var(--eval-field-border)] bg-[var(--eval-total-bg)] px-3 py-2.5 text-xs font-bold text-primary">
              <span>{columns[0].label}</span>
              <span>
                {columns[1].label}
                {editable &&
                configuredRows.some(
                  (r) =>
                    Boolean(r.cells?.[columns[1].key]?.save) &&
                    Boolean(r.cells?.[columns[1].key]?.required),
                ) ? (
                  <span className="ml-0.5 text-error">*</span>
                ) : null}
              </span>
            </div>
            {configuredRows.map((row, rIdx) => {
              const secondCol = columns[1];
              const secondCell = row.cells?.[secondCol.key];
              const secondEditable = editable && Boolean(secondCell?.save);
              const secondType = (secondCell?.type ?? "text").trim().toLowerCase();
              const canPlaceInline =
                !secondEditable ||
                secondType === "checkbox" ||
                secondType === "number" ||
                secondType === "numeric" ||
                secondType === "currency";

              return (
                <div
                  key={`m-static-${row.key}-${rIdx}`}
                  className={
                    canPlaceInline
                      ? "flex items-center justify-between gap-3 px-3 py-2.5"
                      : "flex flex-col gap-1.5 px-3 py-2.5"
                  }
                >
                  <div className="min-w-0 flex-1">
                    {renderCellControl(row, columns[0], undefined, "")}
                  </div>
                  <div
                    className={
                      canPlaceInline
                        ? secondEditable && secondType !== "checkbox"
                          ? "w-24 shrink-0"
                          : "shrink-0 max-w-[48%]"
                        : "w-full"
                    }
                  >
                    {renderCellControl(row, secondCol, undefined, "", canPlaceInline && !secondEditable)}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {rowIds.map((rowId, rIdx) => {
              const rowsToRender = isRepeating ? configuredRows.slice(0, 1) : configuredRows;
              const rowHasStoredValues = Boolean(
                rowId && values.some((entry) => entry.rowId === rowId),
              );
              const validationRowKey = persistedRowIds.length === 0 ? "__new__" : rowId ?? "";

              return rowsToRender.map((row, subIdx) => (
                <div
                  key={`m-${rowId ?? "static"}-${row.key}-${rIdx}-${subIdx}`}
                  className="overflow-hidden rounded-lg border border-border bg-surface"
                >
                  {isRepeating ? (
                    <div className="flex items-center justify-between gap-2 border-b border-border bg-[var(--eval-total-bg)] px-3 py-1.5 text-xs font-bold text-primary">
                      <span>Dòng #{rIdx + 1}</span>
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

                  <div className="grid grid-cols-2 gap-2.5 p-3">
                    {columns.map((col) => {
                      const cell = row.cells?.[col.key];
                      const canEditCell = editable && Boolean(cell?.save);
                      const cellType = (cell?.type ?? "text").trim().toLowerCase();
                      const isCompact = isCompactMobileCellType(cellType);

                      return (
                        <div
                          key={col.key}
                          className={`min-w-0 flex flex-col gap-1 ${
                            isCompact ? "col-span-1" : "col-span-2"
                          }`}
                        >
                          <span className="text-[11px] font-bold uppercase tracking-wide text-[var(--eval-field-title)]">
                            {col.label}
                            {canEditCell && cell?.required ? (
                              <span className="ml-0.5 text-error">*</span>
                            ) : null}
                          </span>
                          {renderCellControl(row, col, rowId, validationRowKey)}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ));
            })}
          </div>
        )}
      </div>

      {/* Desktop horizontal matrix table */}
      <DragScrollArea className="hidden overflow-x-auto overscroll-x-contain rounded-lg border border-border bg-surface md:block">
        <div role="table" className="text-sm" style={{ minWidth: `${minTableWidth}px` }}>
          <div role="rowgroup">
            <div
              role="row"
              className="grid items-center border-b-2 border-[var(--eval-field-border)] bg-[var(--eval-total-bg)] text-left text-xs font-bold text-primary"
              style={{ gridTemplateColumns: gridCols }}
            >
              {columns.map((col) => {
                const colEditable =
                  editable && configuredRows.some((r) => Boolean(r.cells?.[col.key]?.save));
                const colRequired =
                  colEditable && configuredRows.some((r) => Boolean(r.cells?.[col.key]?.required));
                return (
                  <div key={col.key} role="columnheader" className="px-3 py-2.5">
                    <span>{col.label}</span>
                    {colRequired ? <span className="ml-0.5 text-error">*</span> : null}
                  </div>
                );
              })}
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
                  className="grid items-start transition-colors hover:bg-[var(--shell-hover-wash)]"
                  style={{ gridTemplateColumns: gridCols }}
                >
                  {columns.map((col) => (
                    <div key={col.key} role="cell" className="min-w-0 px-3 py-2.5">
                      {renderCellControl(row, col, rowId, validationRowKey)}
                    </div>
                  ))}

                  {isRepeating ? (
                    <div role="cell" className="flex items-start justify-center px-2 py-2.5">
                      <div className="flex min-h-[40px] items-center justify-center">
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
                    </div>
                  ) : null}
                </div>
              ));
            })}
          </div>
        </div>
      </DragScrollArea>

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
