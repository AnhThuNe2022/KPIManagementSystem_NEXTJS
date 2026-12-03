"use client";

import type { ChangeEvent } from "react";
import { Fragment, useEffect, useMemo, useState } from "react";
import type { EvaluationUiBlockDto, FormDefinitionDto, FormFieldDto, FormSectionDto, KPIEvaluationDto, KPIEvaluationItemDto, ReviewerFieldValue } from "../types/kpiEvaluation";
import { kpiEvaluationFormApi } from "../services/kpiEvaluationFormApi";

type Props = {
  definitions: FormDefinitionDto[];
  evaluation: KPIEvaluationDto;
  editable?: boolean;
  onEvaluationChange?: (evaluation: KPIEvaluationDto) => void;
  validationErrors?: string[];
  mode?: "self" | "manager";
};

type TableCellConfig = { type?: string; value?: string | null; save?: boolean; required?: boolean; options?: { value: string; label: string }[] };
type TableColumnConfig = { key: string; label: string };
type TableRowConfig = { key: string; cells: Record<string, TableCellConfig> };
type TableConfig = { columns?: TableColumnConfig[]; fields?: TableRowConfig[] };
type StoredTableValue = { key: string; value?: string | null; rowId?: string | null };
type StoredReviewerValue = ReviewerFieldValue & { value?: unknown };

const cardClass = "rounded-xl border border-[rgb(var(--color-border))] bg-[rgb(var(--color-surface))] p-4 sm:p-5";
const inputClass = "w-full rounded-lg border border-[rgb(var(--color-border))] bg-[rgb(var(--color-page))] px-3 py-2.5 text-sm text-[rgb(var(--color-text))] outline-none transition placeholder:text-[rgb(var(--color-muted))] focus:border-[rgb(var(--color-brand))] focus:ring-2 focus:ring-[rgb(var(--color-brand)/.15)] disabled:opacity-70";

function sectionType(section: FormSectionDto) {
  const value = String(section.type ?? "").toLowerCase();
  if (value === "4" || value.includes("evaluation_work_temp")) return "completion";
  if (value === "2" || value.includes("evaluation_work")) return "work";
  if (value === "3" || value.includes("evaluation_results_summary")) return "summary";
  const normalizedTitle = (section.title ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("vi");
  if (normalizedTitle.includes("danh gia ti le hoan thanh")) return "completion";
  return "normal";
}

function fieldOptions(field: FormFieldDto) {
  if (field.optionsTable?.length) return field.optionsTable;
  return Object.entries(field.options ?? {}).map(([value, label]) => ({ value, label }));
}

function formFieldValue(field: FormFieldDto, evaluation: KPIEvaluationDto): unknown {
  const tableField = field.parentType?.toLowerCase() === "table" || field.parentType?.toLowerCase() === "tablerepeat";
  const key = (tableField ? field.parentKey : field.key)?.trim();
  if (key && Object.prototype.hasOwnProperty.call(evaluation.extraData ?? {}, key)) {
    const raw = evaluation.extraData[key];
    if (isRepeat(field)) return getReviewer(raw, field.reviewerFieldValue)?.value ?? "";
    if (tableField) return raw;
    return raw;
  }
  return field.value ?? "";
}

function parseJsonValue(raw: unknown): unknown {
  if (typeof raw !== "string") return raw;
  try { return JSON.parse(raw) as unknown; } catch { return raw; }
}

function parseReviewers(raw: unknown): StoredReviewerValue[] {
  const parsed = parseJsonValue(raw);
  if (!Array.isArray(parsed)) return [];
  return parsed.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const value = item as Record<string, unknown>;
    const stepId = value.stepId ?? value.StepId;
    if (stepId == null) return [];
    return [{
      ...value,
      stepId: Number(stepId),
      userOrganizationId: Number(value.userOrganizationId ?? value.UserOrganizationId ?? 0),
      userOrganizationName: String(value.userOrganizationName ?? value.UserOrganizationName ?? ""),
      companyId: Number(value.companyId ?? value.CompanyId ?? 0),
      companyName: (value.companyName ?? value.CompanyName ?? null) as string | null,
      value: value.value ?? value.Value,
    } as StoredReviewerValue];
  });
}

function getReviewer(raw: unknown, context?: ReviewerFieldValue | null) {
  if (!context) return undefined;
  return parseReviewers(raw).find((entry) => entry.stepId === context.stepId);
}

function isRepeat(field: FormFieldDto) {
  if (!field.reviewerFieldValue) return false;
  const options = parseJsonValue(field.optionsString) as { repeat?: { enabled?: boolean } } | null;
  return options?.repeat?.enabled === true;
}

function isFieldRequired(field: FormFieldDto) {
  return field.required === true || field.isRequired === true;
}

function fieldValidationKey(field: FormFieldDto) {
  return `field:${field.id}:${field.key ?? ""}`;
}

function isEmptyRequiredValue(value: unknown) {
  return value == null || (typeof value === "string" && value.trim() === "");
}

export function validateKpiEvaluation(definitions: FormDefinitionDto[], evaluation: KPIEvaluationDto, mode: "self" | "manager" = "self") {
  const invalid = new Set<string>();
  const sections = definitions.flatMap((definition) => definition.sections ?? []);
  for (const section of sections) {
    const kind = sectionType(section);
    if (kind === "work" || kind === "summary") continue;
    for (const field of section.fields ?? []) {
      if (field.isVisible === false) continue;
      const type = field.type.trim().toLowerCase();
      if (type === "table" || type === "tablerepeat") {
        const config = parseTableConfig(field.optionsString);
        const values = parseStoredTableValue(formFieldValue(field, evaluation));
        const rowIds = type === "tablerepeat"
          ? [...new Set(values.map((value) => value.rowId).filter((value): value is string => !!value))]
          : [undefined];
        const effectiveRowIds = type === "tablerepeat" ? (rowIds.length ? rowIds : ["__new__"]) : rowIds;
        for (const rowId of effectiveRowIds) {
          for (const row of config?.fields ?? []) {
            for (const [columnKey, cell] of Object.entries(row.cells ?? {})) {
              if (!cell.required || !cell.save) continue;
              const value = findTableCell(values, row.key, columnKey, type === "tablerepeat" ? rowId : undefined)?.value ?? cell.value;
              if (isEmptyRequiredValue(value) || (cell.type?.toLowerCase() === "checkbox" && value !== "true")) {
                invalid.add(`table:${field.id}:${row.key}:${columnKey}:${rowId ?? ""}`);
              }
            }
          }
        }
        if (isFieldRequired(field) && values.length === 0) invalid.add(fieldValidationKey(field));
        continue;
      }
      if (isFieldRequired(field)) {
        const value = formFieldValue(field, evaluation);
        const empty = isEmptyRequiredValue(value) || (type === "checkbox" && value !== true && String(value).toLowerCase() !== "true");
        if (empty) invalid.add(fieldValidationKey(field));
      }
    }
  }
 const items = evaluation.items ?? [];

const missingItems = mode === "manager"
    ? items.filter(item =>
        item.isRoleEdit === true &&
        (item.managerActualValue == null || item.managerActualValue === 0)
    )
    : [...items
        .filter(item => item.isRoleEditMyself === true)
        .reduce((groups, item) => {
            const key = item.kpiIndicatorId;

            const group = groups.get(key) ?? [];
            group.push(item);
            groups.set(key, group);

            return groups;
        }, new Map<number, KPIEvaluationItemDto[]>())
        .values()]
        .filter(group =>
            group.every(item => item.actualValue == null || item.actualValue === 0)
        )
        .flat();
  for (const item of missingItems) invalid.add(`${mode === "manager" ? "manager-item" : "item"}:${item.id}`);
  return [...invalid];
}

export function KPIEvaluationForm({ definitions, evaluation, editable = false, onEvaluationChange, validationErrors = [], mode = "self" }: Props) {
  const invalidFields = useMemo(() => new Set(validationErrors), [validationErrors]);
  const [uiBlocks, setUiBlocks] = useState<EvaluationUiBlockDto[]>([]);
  const [uiBlocksLoading, setUiBlocksLoading] = useState(true);
  const [uiBlocksError, setUiBlocksError] = useState("");
  const sections = useMemo(() => definitions
    .flatMap((definition) => [...(definition.sections ?? [])].sort((left, right) => (left.order ?? 0) - (right.order ?? 0))), [definitions]);

  useEffect(() => {
    if (!validationErrors.length) return;
    const firstInvalid = document.querySelector<HTMLElement>(".kpi-evaluation-invalid");
    firstInvalid?.focus();
    firstInvalid?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [validationErrors]);

  useEffect(() => {
    const controller = new AbortController();
    setUiBlocks([]);
    setUiBlocksError("");
    setUiBlocksLoading(true);
    void kpiEvaluationFormApi.buildRows(evaluation, controller.signal)
      .then((response) => {
        if (!response.success) throw new Error(response.message || "Không dựng được các dòng đánh giá.");
        setUiBlocks(response.data ?? []);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setUiBlocksError(cause instanceof Error ? cause.message : "Không dựng được các dòng đánh giá.");
      })
      .finally(() => { if (!controller.signal.aborted) setUiBlocksLoading(false); });
    return () => controller.abort();
  }, [evaluation.id]);

  function updateExtra(field: FormFieldDto, value: unknown) {
    const tableField = field.parentType?.toLowerCase() === "table" || field.parentType?.toLowerCase() === "tablerepeat";
    const key = (tableField ? field.parentKey : field.key)?.trim();
    if (!key || !onEvaluationChange) return;
    let nextValue = value;
    if (isRepeat(field)) {
      const reviewers = parseReviewers(evaluation.extraData?.[key]);
      const context = field.reviewerFieldValue;
      if (!context) return;
      const index = reviewers.findIndex((entry) => entry.stepId === context.stepId && (!tableField || entry.userOrganizationId === context.userOrganizationId));
      const reviewer: StoredReviewerValue = index >= 0 ? { ...reviewers[index] } : {
        stepId: context.stepId,
        userOrganizationId: context.userOrganizationId,
        userOrganizationName: context.userOrganizationName,
        companyId: context.companyId,
        companyName: context.companyName,
      };
      if (tableField) {
        const tableValues = parseStoredTableValue(reviewer.value);
        reviewer.value = mergeTableValues(tableValues, parseStoredTableValue(value));
      } else reviewer.value = value == null ? null : String(value);
      if (index >= 0) reviewers[index] = reviewer;
      else reviewers.push(reviewer);
      nextValue = reviewers;
    } else if (tableField) {
      nextValue = mergeTableValues(parseStoredTableValue(evaluation.extraData?.[key]), parseStoredTableValue(value));
    }
    onEvaluationChange({
      ...evaluation,
      extraData: { ...(evaluation.extraData ?? {}), [key]: nextValue },
    });
  }

  function updateItem(item: KPIEvaluationItemDto, value: number | null) {
    onEvaluationChange?.({
      ...evaluation,
      items: evaluation.items.map((current) => current.id === item.id ? { ...current, actualValue: value } : current),
    });
  }

  function updateManagerItem(item: KPIEvaluationItemDto, value: number | null) {
    const managerScore = value == null || item.weight == null
      ? 0
      : Math.round((value * item.weight / 100) * 100) / 100;
    onEvaluationChange?.({
      ...evaluation,
      items: evaluation.items.map((current) => current.id === item.id ? { ...current, managerActualValue: value, managerScore } : current),
    });
  }

  return (
    <div className="space-y-5">
      {sections.map((section, index) => (
        <section className={cardClass} key={`${section.id}-${index}`}>
          <div className="mb-4 flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[rgb(var(--color-brand)/.12)] text-sm font-bold text-[rgb(var(--color-brand))]">{index + 1}</span>
            <h2 className="pt-1 text-base font-semibold text-[rgb(var(--color-text))]">{section.title}</h2>
          </div>
          {sectionType(section) === "work" ? (
            uiBlocksLoading ? <p className="rounded-lg bg-[rgb(var(--color-page))] px-4 py-3 text-sm text-[rgb(var(--color-muted))]" role="status">Đang dựng bảng tiêu chí đánh giá…</p>
              : uiBlocksError ? <p className="rounded-lg border border-[rgb(var(--color-accent)/.3)] bg-[rgb(var(--color-accent)/.08)] px-4 py-3 text-sm text-[rgb(var(--color-accent))]" role="alert">{uiBlocksError}</p>
                : <EvaluationWork blocks={uiBlocks} evaluation={evaluation} editable={editable} onChange={updateItem} onManagerChange={updateManagerItem} invalidFields={invalidFields} mode={mode} />
          ) : sectionType(section) === "summary" ? (
            <EvaluationSummary evaluation={evaluation} mode={mode} />
          ) : sectionType(section) === "completion" ? (
            <CompletionRateSection
              fields={(section.fields ?? []).slice().sort((left, right) => (left.order ?? 0) - (right.order ?? 0))}
              evaluation={evaluation}
              editable={editable}
              onChange={updateExtra}
              invalidFields={invalidFields}
            />
          ) : (
            <div className="space-y-4">
              {(section.fields ?? []).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((field) => (
                <DynamicField
                  field={field}
                  key={`${field.id}-${field.key ?? ""}`}
                  value={formFieldValue(field, evaluation)}
                  editable={editable && field.isVisible !== false}
                  invalid={invalidFields.has(fieldValidationKey(field))}
                  invalidFields={invalidFields}
                  onChange={(value) => updateExtra(field, value)}
                />
              ))}
            </div>
          )}
        </section>
      ))}
      {validationErrors.length > 0 && <p className="sr-only" role="alert">Có {validationErrors.length} trường bắt buộc cần được hoàn tất.</p>}
      {sections.length === 0 && <p className="text-sm text-[rgb(var(--color-muted))]">Biểu mẫu chưa có nội dung.</p>}
    </div>
  );
}

function DynamicField({ field, value, editable, onChange, maxValue, invalid = false, invalidFields }: { field: FormFieldDto; value: unknown; editable: boolean; onChange: (value: unknown) => void; maxValue?: number; invalid?: boolean; invalidFields?: Set<string> }) {
  const type = field.type.trim().toLowerCase();
  const label = field.label?.trim() || field.key || "";
  const displayValue = value == null ? "" : String(value);

  if (type === "label") return <p className="whitespace-pre-wrap text-sm text-[rgb(var(--color-muted))]">{label || displayValue}</p>;
  if (type === "checkbox") {
    return <label className="flex min-h-11 items-center gap-3 text-sm text-[rgb(var(--color-text))]">
      <input className={`h-4 w-4 accent-[rgb(var(--color-brand))] ${invalid ? "kpi-evaluation-invalid rounded outline outline-2 outline-[rgb(var(--color-accent))]" : ""}`} data-validation-key={fieldValidationKey(field)} aria-invalid={invalid || undefined} type="checkbox" checked={value === true || displayValue.toLowerCase() === "true"} disabled={!editable} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
      {invalid && <span className="text-xs text-[rgb(var(--color-accent))]">Trường này bắt buộc nhập.</span>}
    </label>;
  }
  if (type === "radio") {
    return <fieldset aria-invalid={invalid || undefined} className={`space-y-2 ${invalid ? "rounded-lg border border-[rgb(var(--color-accent)/.65)] p-3" : ""}`}>
      <legend className="mb-1 text-sm font-medium text-[rgb(var(--color-text))]">{label}{isFieldRequired(field) && <span className="ml-1 text-[rgb(var(--color-accent))]">*</span>}</legend>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {fieldOptions(field).map((option) => <label key={option.value} className="inline-flex items-center gap-2 text-sm text-[rgb(var(--color-text))]">
          <input type="radio" name={`field-${field.id}`} value={option.value} checked={displayValue === option.value} disabled={!editable} data-validation-key={fieldValidationKey(field)} className={`accent-[rgb(var(--color-brand))] ${invalid ? "kpi-evaluation-invalid" : ""}`} onChange={() => onChange(option.value)} />{option.label}
        </label>)}
      </div>
      {invalid && <p className="text-xs text-[rgb(var(--color-accent))]">Vui lòng chọn một giá trị.</p>}
    </fieldset>;
  }
  if (type === "table" || type === "tablerepeat") {
    return <DynamicTable field={field} rawValue={value} editable={editable} onChange={onChange} invalidFields={invalidFields} invalid={invalid} />;
  }

  const isArea = type === "textarea" || type === "textbox";
  const inputType = type === "number" || type === "numeric" || type === "currency" ? "number" : type === "date" ? "date" : "text";
  const common = {
    id: `form-field-${field.id}`,
    className: `${inputClass} ${invalid ? "border-[rgb(var(--color-accent))] ring-2 ring-[rgb(var(--color-accent)/.15)] kpi-evaluation-invalid" : ""}`,
    "data-validation-key": fieldValidationKey(field),
    "aria-invalid": invalid || undefined,
    value: displayValue,
    disabled: !editable,
    required: isFieldRequired(field),
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const entered = event.target.value;
      onChange(maxValue != null && entered !== "" ? Math.min(maxValue, Number(entered)) : entered);
    },
  };

  return <label className="block space-y-1.5">
    <span className="text-sm font-medium text-[rgb(var(--color-text))]">{label}{isFieldRequired(field) && <span className="ml-1 text-[rgb(var(--color-accent))]">*</span>}</span>
    {isArea ? <textarea {...common} rows={field.lines ?? 3} /> : <input {...common} type={inputType} max={inputType === "number" ? maxValue : undefined} step={inputType === "number" ? "any" : undefined} />}
    {invalid && <span className="block text-xs text-[rgb(var(--color-accent))">Trường này bắt buộc nhập.</span>}
  </label>;
}

function CompletionRateSection({ fields, evaluation, editable, onChange, invalidFields }: {
  fields: FormFieldDto[];
  evaluation: KPIEvaluationDto;
  editable: boolean;
  onChange: (field: FormFieldDto, value: unknown) => void;
  invalidFields: Set<string>;
}) {
  const numericFields = fields.filter((field) => ["number", "numeric"].includes(field.type.trim().toLowerCase()));
  const total = numericFields.reduce((sum, field) => {
    const raw = formFieldValue(field, evaluation);
    const value = raw === "" || raw == null ? 0 : Number(raw);
    return sum + (Number.isFinite(value) ? value : 0);
  }, 0);

  if (!fields.length) return <p className="text-sm text-[rgb(var(--color-muted))]">Chưa có tiêu chí tỷ lệ hoàn thành.</p>;
  return <div className="overflow-x-auto rounded-lg border border-[rgb(var(--color-border))]">
    <table className="w-full min-w-[560px] text-sm">
      <thead><tr className="bg-[rgb(var(--color-page))] text-left text-xs font-semibold uppercase tracking-wide text-[rgb(var(--color-muted))]">
        <th className="px-3 py-3">Tiêu chí</th><th className="w-44 px-3 py-3 text-right">Điểm (tối đa 100)</th>
      </tr></thead>
      <tbody>
        {fields.map((field) => {
          const numeric = ["number", "numeric"].includes(field.type.trim().toLowerCase());
          return <tr key={`${field.id}-${field.key ?? ""}`} className="border-t border-[rgb(var(--color-border))]">
            <td className="px-3 py-3 font-medium text-[rgb(var(--color-text))]">{field.label || field.key || "Tiêu chí"}</td>
            <td className="px-3 py-2 text-right">
              <DynamicField
                field={{ ...field, label: "" }}
                value={formFieldValue(field, evaluation)}
                editable={editable && field.isVisible !== false}
                invalid={invalidFields.has(fieldValidationKey(field))}
                invalidFields={invalidFields}
                maxValue={numeric ? 100 : undefined}
                onChange={(value) => onChange(field, value)}
              />
            </td>
          </tr>;
        })}
        <tr className="border-t-2 border-[rgb(var(--color-border))] bg-[rgb(var(--color-page))] font-semibold">
          <td className="px-3 py-3 text-[rgb(var(--color-text))]">Tổng điểm</td>
          <td className="px-3 py-3 text-right tabular-nums text-[rgb(var(--color-text))]">{total.toLocaleString("vi-VN", { maximumFractionDigits: 2 })}</td>
        </tr>
      </tbody>
    </table>
  </div>;
}

function parseTableConfig(raw: string | null | undefined): TableConfig | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as TableConfig;
    return Array.isArray(parsed.columns) && Array.isArray(parsed.fields) ? parsed : null;
  } catch {
    return null;
  }
}

function parseStoredTableValue(raw: unknown): StoredTableValue[] {
  try {
    const parsed = parseJsonValue(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const value = item as Record<string, unknown>;
      const key = value.key ?? value.Key;
      if (typeof key !== "string") return [];
      const cellValue = value.value ?? value.Value;
      const rowId = value.rowId ?? value.RowId;
      return [{ key, value: cellValue == null ? null : String(cellValue), rowId: rowId == null ? null : String(rowId) }];
    });
  } catch {
    return [];
  }
}

function findTableCell(values: StoredTableValue[], rowKey: string, columnKey: string, rowId?: string) {
  const joinedKey = rowId ? `${rowId}_${rowKey}_${columnKey}` : `${rowKey}_${columnKey}`;
  const backendKey = `${rowKey}_${columnKey}`;
  return values.find((entry) => entry.key === joinedKey && (rowId ? entry.rowId === rowId : !entry.rowId))
    ?? values.find((entry) => entry.key === backendKey && (rowId ? entry.rowId === rowId : !entry.rowId));
}

function mergeTableValues(current: StoredTableValue[], incoming: StoredTableValue[]) {
  const next = [...current];
  for (const value of incoming) {
    const index = next.findIndex((item) => item.key === value.key && (item.rowId ?? null) === (value.rowId ?? null));
    if (index >= 0) next[index] = value;
    else next.push(value);
  }
  return next;
}

function DynamicTable({ field, rawValue, editable, onChange, invalidFields, invalid = false }: { field: FormFieldDto; rawValue: unknown; editable: boolean; onChange: (value: unknown) => void; invalidFields?: Set<string>; invalid?: boolean }) {
  const config = parseTableConfig(field.optionsString);
  const values = parseStoredTableValue(rawValue);
  const repeating = field.type.toLowerCase() === "tablerepeat";
  const storedRowIds = [...new Set(values.map((value) => value.rowId).filter((value): value is string => !!value))];
  const rowIds = repeating
    ? [...new Set([...storedRowIds, ...(!storedRowIds.length ? ["__new__"] : [])])]
    : [];
  const columns = config?.columns ?? [];
  const configuredRows = config?.fields ?? [];

  if (!columns.length || !configuredRows.length) {
    return <div className="md:col-span-2"><p className="text-sm font-medium text-[rgb(var(--color-text))]">{field.label}</p><p className="mt-1 text-xs text-[rgb(var(--color-muted))]">Bảng chưa có cấu hình cột hoặc dòng.</p></div>;
  }

  function currentCell(rowKey: string, columnKey: string, rowId?: string) {
    const key = repeating ? `${rowId}_${rowKey}_${columnKey}` : `${rowKey}_${columnKey}`;
    const saved = findTableCell(values, rowKey, columnKey, repeating ? rowId : undefined);
    const configured = configuredRows.find((row) => row.key === rowKey)?.cells?.[columnKey];
    return { key, value: saved?.value ?? configured?.value ?? "", cell: configured };
  }

  function changeCell(key: string, value: string, rowId?: string) {
    const next = values.filter((entry) => entry.key !== key || (repeating && entry.rowId !== rowId));
    next.push({ key, value, rowId: repeating ? rowId : null });
    onChange(next);
  }

  function deleteRow(rowId: string) {
    onChange(values.filter((entry) => entry.rowId !== rowId));
  }

  function addRow() {
    const rowId = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `row-${Date.now()}`;
    // Persist a row marker for every configured cell so an untouched blank row
    // survives saving and reloading the evaluation.
    const rowValues = configuredRows.flatMap((row) => columns.map((column) => ({
      key: `${rowId}_${row.key}_${column.key}`,
      value: "",
      rowId,
    })));
    onChange(mergeTableValues(values, rowValues));
  }

  const renderCell = (rowKey: string, column: TableColumnConfig, rowId?: string) => {
    const { key, value, cell } = currentCell(rowKey, column.key, rowId);
    const canEditCell = editable && !!cell?.save;
    const type = cell?.type?.toLowerCase() ?? "text";
    const options = cell?.options ?? [];
    const validationKey = `table:${field.id}:${rowKey}:${column.key}:${rowId ?? ""}`;
    const invalid = invalidFields?.has(validationKey) ?? false;
    const validationProps = { "data-validation-key": validationKey, "aria-invalid": invalid || undefined, className: `${inputClass} ${invalid ? "border-[rgb(var(--color-accent))] kpi-evaluation-invalid" : ""}` };
    if (type === "checkbox") return <input {...validationProps} aria-label={column.label} type="checkbox" checked={value === "true"} disabled={!canEditCell} onChange={(event) => changeCell(key, String(event.target.checked), rowId)} />;
    if (type === "radio" || type === "select") return <select {...validationProps} aria-label={column.label} value={value} disabled={!canEditCell} required={cell?.required} onChange={(event) => changeCell(key, event.target.value, rowId)}>
      <option value="">Chọn…</option>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>;
    if (type === "textarea" || type === "textbox") return <textarea {...validationProps} aria-label={column.label} rows={2} value={value} disabled={!canEditCell} required={cell?.required} onChange={(event) => changeCell(key, event.target.value, rowId)} />;
    const inputType = type === "number" || type === "numeric" || type === "currency" ? "number" : type === "date" ? "date" : "text";
    return <input {...validationProps} aria-label={column.label} type={inputType} step={inputType === "number" ? "any" : undefined} value={value} disabled={!canEditCell} required={cell?.required} onChange={(event) => changeCell(key, event.target.value, rowId)} />;
  };

  return <div className={`md:col-span-2 ${invalid ? "rounded-lg border border-[rgb(var(--color-accent))] p-3 kpi-evaluation-invalid" : ""}`} tabIndex={invalid ? -1 : undefined} data-validation-key={fieldValidationKey(field)}>
    <p className="mb-2 text-sm font-medium text-[rgb(var(--color-text))]">{field.label}</p>
    <div className="overflow-x-auto rounded-lg border border-[rgb(var(--color-border))]">
      <table className="w-full min-w-[560px] text-sm">
        <thead><tr className="bg-[rgb(var(--color-page))] text-left text-xs font-semibold text-[rgb(var(--color-muted))]">
          {columns.map((column) => <th key={column.key} className="px-3 py-2.5">{column.label}</th>)}
          {repeating && <th className="w-12 px-2 py-2.5"><span className="sr-only">Thao tác</span></th>}
        </tr></thead>
        <tbody>
          {repeating ? rowIds.map((rowId) => {
            const row = configuredRows[0];
            if (!row) return null;
            return <tr key={rowId} className="border-t border-[rgb(var(--color-border))]">
              {columns.map((column) => <td key={column.key} className="min-w-40 px-2 py-2">{renderCell(row.key, column, rowId)}</td>)}
              <td className="px-2 py-2"><button type="button" disabled={!editable} className="rounded-md px-2 py-1 text-sm text-[rgb(var(--color-accent))] disabled:opacity-40" onClick={() => deleteRow(rowId)} aria-label="Xóa dòng">×</button></td>
            </tr>;
          }) : configuredRows.map((row) => <tr key={row.key} className="border-t border-[rgb(var(--color-border))]">
            {columns.map((column) => <td key={column.key} className="min-w-40 px-2 py-2">{renderCell(row.key, column)}</td>)}
          </tr>)}
        </tbody>
      </table>
    </div>
    {repeating && <button type="button" disabled={!editable} onClick={addRow} className="mt-2 rounded-lg border border-[rgb(var(--color-brand)/.4)] px-3 py-2 text-sm font-medium text-[rgb(var(--color-brand))] disabled:opacity-50">Thêm dòng</button>}
  </div>;
}

function EvaluationWork({ blocks, evaluation, editable, onChange, onManagerChange, invalidFields, mode }: { blocks: EvaluationUiBlockDto[]; evaluation: KPIEvaluationDto; editable: boolean; onChange: (item: KPIEvaluationItemDto, value: number | null) => void; onManagerChange: (item: KPIEvaluationItemDto, value: number | null) => void; invalidFields: Set<string>; mode: "self" | "manager" }) {
  const currentItems = new Map((evaluation.items ?? []).map((item) => [item.id, item]));
  const resolveItem = (item: KPIEvaluationItemDto | null | undefined) => item ? currentItems.get(item.id) ?? item : undefined;
  if (!blocks.length) return <p className="text-sm text-[rgb(var(--color-muted))]">Chưa có chỉ tiêu đánh giá.</p>;
  const managerColumnCount = blocks.reduce((maximum, block) => Math.max(maximum, block.managers?.length ?? 0), 0);
  const employeeTotalScore = (evaluation.items ?? []).reduce((total, item) => total + (item.score ?? 0), 0);
  const managerTotalScore = calcWeightedManagerScore(evaluation.items ?? []);

  return <div className="overflow-x-auto rounded-xl border border-[rgb(var(--color-border))]">
    <table className="w-full min-w-[560px] border-collapse text-sm">
      <thead>
        <tr className="bg-[rgb(var(--color-page))] text-left text-xs uppercase tracking-wide text-[rgb(var(--color-muted))]">
          <th className="px-4 py-3">Tiêu chí đánh giá</th>
          <th className="w-28 px-3 py-3 text-right">Trọng số</th>
          <th className="w-28 border-l border-[rgb(var(--color-border))] px-3 py-3 text-right">NLĐ</th>
          {managerColumnCount > 0 && <th colSpan={managerColumnCount} className="border-l border-[rgb(var(--color-border))] px-3 py-3 text-center text-[rgb(var(--color-brand))]">Quản lý</th>}
        </tr>
      </thead>
      <tbody>
        {blocks.map((block, blockIndex) => <Fragment key={block.groupKey || `${block.kpiGroupName}-${blockIndex}`}>
          <tr className="border-t border-[rgb(var(--color-border))] bg-[rgb(var(--color-brand)/.07)]">
            <td className="px-4 py-2.5 font-bold text-[rgb(var(--color-text))]">{block.kpiGroupName}</td>
            <td className="px-3 py-2.5 text-right font-bold tabular-nums text-[rgb(var(--color-text))]">{Number(block.groupWeight ?? 0).toLocaleString("vi-VN", { maximumFractionDigits: 2 })}%</td>
            <td className="border-l border-[rgb(var(--color-border))]" />
            {(block.managers ?? []).map((manager, managerIndex) => <td key={`${manager.userOrganizationId ?? managerIndex}`} className="w-32 px-3 py-2.5 text-center font-semibold text-[rgb(var(--color-brand))]">{manager.name || ""}</td>)}
            {Array.from({ length: Math.max(0, managerColumnCount - (block.managers?.length ?? 0)) }, (_, index) => <td key={`empty-manager-${index}`} />)}
          </tr>
          {(block.rows ?? []).map((row, rowIndex) => {
            const items = (row.items ?? []).map(resolveItem).filter((item): item is KPIEvaluationItemDto => !!item);
            const first = items[0];
            const employeeItem = resolveItem(row.myself);
            if (!first) return null;
            const employeeInvalidKey = employeeItem ? `item:${employeeItem.id}` : "";
            const employeeInvalid = employeeInvalidKey ? invalidFields.has(employeeInvalidKey) : false;
            return <tr key={`${first.id}-${rowIndex}`} className="border-t border-[rgb(var(--color-border))] align-middle">
              <td className="px-4 py-3"><span className="font-medium text-[rgb(var(--color-text))]">- {row.title}</span>{first.evaluationGuide && <p className="mt-1 whitespace-pre-wrap text-xs text-[rgb(var(--color-muted))]">{first.evaluationGuide}</p>}</td>
              <td className="px-3 py-3 text-right tabular-nums">{first.weight == null ? "—" : `${Number(first.weight).toLocaleString("vi-VN", { maximumFractionDigits: 2 })}%`}</td>
              <td tabIndex={employeeInvalid ? -1 : undefined} data-validation-key={employeeItem ? employeeInvalidKey : undefined} className={`border-l border-[rgb(var(--color-border))] px-3 py-3 text-right tabular-nums ${employeeInvalid ? "kpi-evaluation-invalid rounded-md bg-[rgb(var(--color-accent)/.08)]" : ""}`}>
                {employeeItem && editable && employeeItem.isRoleEditMyself ? <input aria-label={`Thực tế nhân viên: ${employeeItem.kpiIndicatorName ?? row.title}`} data-validation-key={employeeInvalidKey} aria-invalid={employeeInvalid || undefined} type="number" min={1} max={100} step="any" className={`${inputClass} min-w-24 text-right ${employeeInvalid ? "border-[rgb(var(--color-accent))] kpi-evaluation-invalid" : ""}`} value={employeeItem.actualValue ?? ""} onChange={(event) => onChange(employeeItem, event.target.value === "" ? null : Math.min(100, Number(event.target.value)))} /> : <span>{employeeItem?.actualValue ?? ""}</span>}
              </td>
              {(block.managers ?? []).map((manager, managerIndex) => {
                const managerItem = items.find((item) => item.userOrganizationId === manager.userOrganizationId);
                const invalidKey = managerItem ? `manager-item:${managerItem.id}` : "";
                const invalid = !!invalidKey && invalidFields.has(invalidKey);
                return <td key={`${manager.userOrganizationId ?? managerIndex}`} tabIndex={invalid ? -1 : undefined} className={`border-l border-[rgb(var(--color-border))] px-3 py-3 text-right tabular-nums ${invalid ? "kpi-evaluation-invalid rounded-md bg-[rgb(var(--color-accent)/.08)]" : ""}`}>
                  {managerItem && managerModeEditable(editable, mode, managerItem) ? <input aria-label={`Giá trị ${manager.name || "quản lý"}: ${row.title}`} data-validation-key={invalidKey} aria-invalid={invalid || undefined} type="number" min={1} max={100} step="any" className={`${inputClass} min-w-24 text-right ${invalid ? "border-[rgb(var(--color-accent))] kpi-evaluation-invalid" : ""}`} value={managerItem.managerActualValue ?? ""} onChange={(event) => onManagerChange(managerItem, event.target.value === "" ? null : Math.min(100, Number(event.target.value)))} /> : <span>{managerItem?.managerActualValue ?? ""}</span>}
                  {invalid && <span className="mt-1 block text-xs text-[rgb(var(--color-accent))]">Vui lòng nhập giá trị thực tế.</span>}
                </td>;
              })}
              {Array.from({ length: Math.max(0, managerColumnCount - (block.managers?.length ?? 0)) }, (_, index) => <td key={`empty-manager-${index}`} />)}
            </tr>;
          })}
        </Fragment>)}
        <tr className="border-t-2 border-[rgb(var(--color-border))] bg-[rgb(var(--color-page))] font-semibold">
          <td className="px-4 py-3 text-[rgb(var(--color-text))]">Tổng điểm:</td>
          <td />
          <td className="border-l border-[rgb(var(--color-border))] px-3 py-3 text-right tabular-nums">{employeeTotalScore.toLocaleString("vi-VN", { maximumFractionDigits: 2 })}</td>
          {Array.from({ length: managerColumnCount }, (_, index) => <td key={`manager-total-${index}`} className="border-l border-[rgb(var(--color-border))] px-3 py-3 text-right tabular-nums">{index === managerColumnCount - 1 ? managerTotalScore.toLocaleString("vi-VN", { maximumFractionDigits: 2 }) : ""}</td>)}
        </tr>
      </tbody>
    </table>
  </div>;
}

function managerItemScore(item?: KPIEvaluationItemDto) {
  if (!item) return 0;
  if (item.managerScore != null) return item.managerScore;
  if (item.managerActualValue == null || item.weight == null) return 0;
  return Math.round((item.managerActualValue * item.weight / 100) * 100) / 100;
}

function calcWeightedManagerScore(items: KPIEvaluationItemDto[]) {
  const scoresByIndicator = new Map<number, number[]>();
  for (const item of items) {
    if (item.managerScore == null) continue;
    const scores = scoresByIndicator.get(item.kpiIndicatorId) ?? [];
    scores.push(item.managerScore);
    scoresByIndicator.set(item.kpiIndicatorId, scores);
  }
  const total = [...scoresByIndicator.values()].reduce(
    (sum, scores) => sum + scores.reduce((scoreTotal, score) => scoreTotal + score, 0) / scores.length,
    0,
  );
  return Math.round((total + Number.EPSILON) * 100) / 100;
}

function managerModeEditable(editable: boolean, mode: "self" | "manager", item?: KPIEvaluationItemDto) {
  return editable && mode === "manager" && item?.isRoleEdit === true;
}

function EvaluationSummary({ evaluation, mode }: { evaluation: KPIEvaluationDto; mode: "self" | "manager" }) {
  const rules = [...(evaluation.listKpiEvaluationRuleRows ?? [])].sort((left, right) => left.priority - right.priority);
  const score = evaluationScore(evaluation, mode);
  const result = rules.find((rule) => {
    const minOk = rule.minScore == null || (rule.minOperator === ">" ? score > rule.minScore : score >= rule.minScore);
    const maxOk = rule.maxScore == null || (rule.maxOperator === "<" ? score < rule.maxScore : score <= rule.maxScore);
    return minOk && maxOk;
  });

  if (!rules.length) return <p className="text-sm text-[rgb(var(--color-muted))]">Chưa có thang kết quả đánh giá.</p>;
  return <div className="overflow-x-auto rounded-lg border border-[rgb(var(--color-border))]">
    <table className="w-full min-w-[620px] table-fixed break-words text-sm">
      <thead><tr className="bg-[rgb(var(--color-page))] text-center font-semibold text-[rgb(var(--color-text))]">
        <th className="px-3 py-3">Điểm đánh giá</th><th className="px-3 py-3">Hệ số hoàn thành</th><th className="px-3 py-3">KQ đánh giá</th>
      </tr></thead>
      <tbody>
        {rules.map((rule, index) => <tr key={`${rule.priority}-${index}`} className="border-t border-[rgb(var(--color-border))]">
          <td className="px-3 py-2">{rule.scoreRangeText}</td>
          <td className="px-3 py-2 text-center">{rule.resultText}</td>
          {index === 0 && <td rowSpan={rules.length} className="px-3 py-2 text-center align-middle font-bold">{result?.resultText || "—"}</td>}
        </tr>)}
      </tbody>
    </table>
    <p className="border-t border-[rgb(var(--color-border))] bg-[rgb(var(--color-page))] px-3 py-3 text-right text-sm font-semibold text-[rgb(var(--color-text))]">
      Tổng điểm đánh giá: <span className="tabular-nums">{score.toLocaleString("vi-VN", { maximumFractionDigits: 2 })}</span>
    </p>
  </div>;
}

function evaluationScore(evaluation: KPIEvaluationDto, mode: "self" | "manager") {
  const byIndicator = new Map<number, KPIEvaluationItemDto[]>();
  for (const item of evaluation.items ?? []) {
    byIndicator.set(item.kpiIndicatorId, [...(byIndicator.get(item.kpiIndicatorId) ?? []), item]);
  }
  const scoredItems = [...byIndicator.values()].map((items) => mode === "manager"
    ? items.find((item) => item.isRoleEdit) ?? items.find((item) => item.managerScore != null) ?? items[0]
    : items.find((item) => item.isRoleEditMyself) ?? items[0]);
  if (mode === "manager") return scoredItems.reduce((sum, item) => sum + managerItemScore(item), 0);
  const itemTotal = scoredItems.reduce((sum, item) => sum + (item.score ?? 0), 0);
  if (scoredItems.some((item) => item.score != null)) return itemTotal;
  return evaluation.totalScore ?? 0;
}
