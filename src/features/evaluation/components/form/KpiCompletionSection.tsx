"use client";

import React from "react";
import type { FormFieldDto, FormSectionDto, KPIEvaluationDto } from "../../types";
import { formFieldValue, isFieldRequired } from "../../utils/kpiFormParsers";
import { evalNumberFmt } from "../../utils/kpiFormScoring";
import { KpiDynamicField } from "./KpiDynamicField";

export function KpiCompletionSection({
  section,
  fields,
  evaluation,
  editable,
  invalidSet,
  onUpdateField,
}: {
  section: FormSectionDto;
  fields: FormFieldDto[];
  evaluation: KPIEvaluationDto;
  editable: boolean;
  invalidSet: Set<string>;
  onUpdateField: (field: FormFieldDto, nextVal: unknown, replaceTable?: boolean) => void;
}) {
  if (fields.length === 0) {
    return <p className="text-sm text-secondary">Chưa có tiêu chí tỷ lệ hoàn thành.</p>;
  }

  const completionTotal = fields.reduce((sum, field) => {
    const ft = (field.type ?? "").trim().toLowerCase();
    if (ft !== "number" && ft !== "numeric") return sum;
    const n = Number(formFieldValue(field, evaluation));
    return Number.isFinite(n) ? sum + n : sum;
  }, 0);

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      <div role="table" aria-label={section.title} className="text-sm">
        <div role="rowgroup">
          <div
            role="row"
            className="ds-eval-completion-grid grid items-center bg-[var(--eval-group-bg)] text-xs font-bold uppercase tracking-wide text-[var(--eval-group-ink)]"
          >
            <div role="columnheader" className="px-3 py-2.5 text-left sm:py-3">
              Tiêu chí
            </div>
            <div role="columnheader" className="px-2.5 py-2.5 text-right sm:px-3 sm:py-3">
              <span className="sm:hidden">Điểm</span>
              <span className="hidden sm:inline">Điểm (tối đa 100)</span>
            </div>
          </div>
        </div>

        <div role="rowgroup" className="divide-y divide-border">
          {fields.map((field) => {
            const ft = (field.type ?? "").trim().toLowerCase();
            const isNumeric = ft === "number" || ft === "numeric";
            return (
              <div
                key={`${field.id}-${field.key ?? ""}`}
                role="row"
                className="ds-eval-completion-grid grid items-center transition-colors hover:bg-[var(--shell-hover-wash)]"
              >
                <div
                  role="cell"
                  className="min-w-0 break-words px-3 py-2.5 font-medium text-primary sm:py-3"
                >
                  {field.label?.trim() || field.key || "Tiêu chí"}
                  {isFieldRequired(field) ? <span className="ml-1 text-error">*</span> : null}
                </div>
                <div role="cell" className="min-w-0 px-2 py-2 text-right sm:px-3">
                  <KpiDynamicField
                    field={field}
                    value={formFieldValue(field, evaluation)}
                    editable={editable && field.isVisible !== false}
                    maxValue={isNumeric ? 100 : undefined}
                    invalidSet={invalidSet}
                    hideLabel
                    onChange={(next, replace) => onUpdateField(field, next, replace)}
                  />
                </div>
              </div>
            );
          })}
          <div
            role="row"
            className="ds-eval-completion-grid grid items-center border-t-2 border-[var(--eval-field-border)] bg-[var(--eval-total-bg)] font-bold"
          >
            <div role="cell" className="px-3 py-2.5 text-primary sm:py-3">
              Tổng điểm
            </div>
            <div
              role="cell"
              className="px-2.5 py-2.5 text-right text-base font-bold tabular-nums text-[var(--eval-section-title)] sm:px-3 sm:py-3"
            >
              {evalNumberFmt.format(completionTotal)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
