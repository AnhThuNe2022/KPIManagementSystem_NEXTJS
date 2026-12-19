"use client";

import React, { useMemo } from "react";
import {
  AppCheckbox,
  AppDateInput,
  AppNumberInput,
  AppRadioList,
  AppSelect,
  AppTextArea,
  AppTextInput,
} from "@/components/ds";
import type { FormFieldDto, FormFieldOption } from "../../types";
import { isFieldRequired } from "../../utils/kpiFormParsers";
import { KpiDynamicTable } from "./KpiDynamicTable";

export function KpiDynamicField({
  field,
  value,
  editable,
  maxValue,
  invalidSet,
  onChange,
  hideLabel = false,
}: {
  field: FormFieldDto;
  value: unknown;
  editable: boolean;
  maxValue?: number;
  invalidSet: Set<string>;
  onChange: (nextVal: unknown, replaceTable?: boolean) => void;
  hideLabel?: boolean;
}) {
  const fieldType = (field.type ?? "text").trim().toLowerCase();
  const displayValue = value == null ? "" : String(value);
  const labelText = field.label?.trim() || field.key || "";
  const required = isFieldRequired(field);
  const invalid = invalidSet.has(`field:${field.id}:${field.key ?? ""}`);

  const options = useMemo<FormFieldOption[]>(() => {
    if (field.optionsTable && field.optionsTable.length > 0) {
      return field.optionsTable;
    }
    return Object.entries(field.options ?? {}).map(([k, v]) => ({ value: k, label: v }));
  }, [field.options, field.optionsTable]);

  if (fieldType === "label") {
    return (
      <p className="whitespace-pre-wrap text-sm text-secondary">
        {labelText || displayValue}
      </p>
    );
  }

  if (fieldType === "table" || fieldType === "tablerepeat") {
    return (
      <div className="space-y-2">
        {!hideLabel && labelText ? (
          <p className="text-sm font-medium text-primary">
            {labelText}
            {required ? <span className="ml-1 text-error">*</span> : null}
          </p>
        ) : null}
        <KpiDynamicTable
          field={field}
          rawValue={value}
          editable={editable}
          invalidSet={invalidSet}
          onChange={(next, replace) => onChange(next, replace)}
        />
      </div>
    );
  }

  const invalidWrapClass = invalid ? "ds-eval-invalid rounded-lg" : undefined;

  if (fieldType === "checkbox") {
    const checked = value === true || displayValue.toLowerCase() === "true";
    return (
      <div
        tabIndex={invalid ? -1 : undefined}
        className={`flex min-h-11 flex-col justify-center gap-1 ${
          invalid ? "ds-eval-invalid rounded-lg border p-2.5" : ""
        }`}
      >
        <AppCheckbox
          label={required && labelText ? `${labelText} *` : labelText || "Chọn"}
          value={checked}
          isDisabled={!editable}
          onChange={(next) => onChange(next)}
        />
        {invalid ? <span className="text-xs text-error">Trường này bắt buộc nhập.</span> : null}
      </div>
    );
  }

  if (fieldType === "radio") {
    return (
      <div
        tabIndex={invalid ? -1 : undefined}
        className={invalid ? "ds-eval-invalid rounded-lg border p-3" : undefined}
      >
        <AppRadioList
          label={required && labelText ? `${labelText} *` : labelText || "Lựa chọn"}
          value={displayValue}
          options={options.map((opt) => ({
            value: opt.value,
            label: opt.label,
            disabled: !editable,
          }))}
          orientation="horizontal"
          error={invalid ? "Vui lòng chọn một giá trị." : undefined}
          onChange={(next) => onChange(next)}
        />
      </div>
    );
  }

  if (fieldType === "select" && options.length > 0) {
    return (
      <div tabIndex={invalid ? -1 : undefined} className={invalidWrapClass}>
        <AppSelect
          label={labelText || "Lựa chọn"}
          isLabelHidden={hideLabel || !labelText}
          options={options}
          value={displayValue}
          isDisabled={!editable}
          isRequired={required}
          error={invalid ? "Vui lòng chọn một giá trị." : undefined}
          onChange={(next) => onChange(next)}
        />
      </div>
    );
  }

  if (fieldType === "textarea" || fieldType === "textbox") {
    return (
      <div tabIndex={invalid ? -1 : undefined} className={invalidWrapClass}>
        <AppTextArea
          label={labelText || "Nội dung"}
          isLabelHidden={hideLabel || !labelText}
          rows={field.lines && field.lines > 0 ? field.lines : 3}
          value={displayValue}
          isDisabled={!editable}
          isRequired={required}
          error={invalid ? "Trường này bắt buộc nhập." : undefined}
          onChange={(next) => onChange(next)}
        />
      </div>
    );
  }

  if (fieldType === "number" || fieldType === "numeric" || fieldType === "currency") {
    const trimmed = displayValue.trim();
    const parsedNum = trimmed === "" ? null : Number(trimmed);
    const numValue = parsedNum != null && Number.isFinite(parsedNum) ? parsedNum : null;

    const outOfRange =
      maxValue != null && numValue != null && (numValue < 0 || numValue > maxValue);

    return (
      <div
        tabIndex={invalid ? -1 : undefined}
        className={invalidWrapClass}
        onBlur={() => {
          if (maxValue != null && numValue != null && outOfRange) {
            onChange(String(Math.max(0, Math.min(maxValue, numValue))));
          }
        }}
      >
        <AppNumberInput
          label={labelText || "Giá trị"}
          isLabelHidden={hideLabel || !labelText}
          min={maxValue != null ? 0 : undefined}
          max={maxValue}
          step={0.01}
          value={numValue}
          isDisabled={!editable}
          isRequired={required}
          error={
            invalid
              ? "Trường này bắt buộc nhập."
              : outOfRange
                ? `Giá trị hợp lệ từ 0 đến ${maxValue}.`
                : undefined
          }
          onChange={(next) => {
            onChange(next == null ? "" : String(next));
          }}
        />
      </div>
    );
  }

  if (fieldType === "date") {
    return (
      <div tabIndex={invalid ? -1 : undefined} className={invalidWrapClass}>
        <AppDateInput
          label={labelText || "Ngày"}
          isLabelHidden={hideLabel || !labelText}
          value={displayValue}
          isDisabled={!editable}
          isRequired={required}
          hasClear={editable}
          error={invalid ? "Trường này bắt buộc nhập." : undefined}
          onChange={(next) => onChange(next)}
        />
      </div>
    );
  }

  return (
    <div tabIndex={invalid ? -1 : undefined} className={invalidWrapClass}>
      <AppTextInput
        label={labelText || "Thông tin"}
        isLabelHidden={hideLabel || !labelText}
        value={displayValue}
        isDisabled={!editable}
        isRequired={required}
        error={invalid ? "Trường này bắt buộc nhập." : undefined}
        onChange={(next) => onChange(next)}
      />
    </div>
  );
}
