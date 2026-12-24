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

const currencyFmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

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
  const isEmpty = displayValue.trim() === "";
  const showError = invalid || (editable && required && isEmpty);

  const options = useMemo<FormFieldOption[]>(() => {
    if (field.optionsTable && field.optionsTable.length > 0) {
      return field.optionsTable;
    }
    return Object.entries(field.options ?? {}).map(([k, v]) => ({ value: k, label: v }));
  }, [field.options, field.optionsTable]);

  if (fieldType === "label") {
    return (
      <p className="whitespace-pre-wrap text-sm font-semibold text-[var(--eval-field-title)]">
        {labelText || displayValue}
      </p>
    );
  }

  const cardClass = (hasError: boolean, hasSubmitInvalid = invalid) =>
    `rounded-xl border bg-surface p-3.5 transition-colors sm:p-4 ${
      hasSubmitInvalid ? "ds-eval-invalid " : ""
    }${hasError ? "border-[var(--eval-error-border)]" : "border-[var(--eval-field-border)]"}`;

  const renderFieldHeading = (hasError: boolean) =>
    !hideLabel && labelText ? (
      <p
        className={`mb-2 text-sm font-semibold leading-snug ${
          hasError ? "text-[var(--eval-error-ink)]" : "text-[var(--eval-field-title)]"
        }`}
      >
        {labelText}
        {required ? <span className="ml-1 text-[var(--eval-error-ink)]">*</span> : null}
      </p>
    ) : null;

  const renderFieldError = (hasError: boolean, message?: string) =>
    hasError && !hideLabel ? (
      <p className="mt-1.5 text-xs font-medium text-[var(--eval-error-ink)]">
        {message ??
          (labelText ? `Mục [${labelText}] không được để trống` : "Trường này không được để trống")}
      </p>
    ) : null;

  if (fieldType === "table" || fieldType === "tablerepeat") {
    return (
      <div>
        <div className={hideLabel ? "space-y-2" : cardClass(invalid, invalid)}>
          {renderFieldHeading(invalid)}
          <KpiDynamicTable
            field={field}
            rawValue={value}
            editable={editable}
            invalidSet={invalidSet}
            onChange={(next, replace) => onChange(next, replace)}
          />
        </div>
        {renderFieldError(invalid)}
      </div>
    );
  }

  const invalidWrapClass = invalid ? "ds-eval-invalid rounded-lg" : undefined;

  const renderReadOnlyBox = (text: string, isNumeric = false) => {
    if (hideLabel) {
      return (
        <span
          className={`inline-block font-semibold text-primary ${isNumeric ? "tabular-nums" : ""}`}
        >
          {text || <span className="font-normal text-secondary">—</span>}
        </span>
      );
    }
    return (
      <div
        className={`min-h-[42px] whitespace-pre-wrap break-words rounded-lg border border-[var(--eval-field-border)] bg-[var(--eval-readonly-bg)] px-3 py-2.5 text-sm font-medium leading-relaxed text-primary ${
          isNumeric ? "tabular-nums" : ""
        }`}
      >
        {text || <span className="font-normal text-secondary">—</span>}
      </div>
    );
  };

  if (fieldType === "checkbox") {
    const checked = value === true || displayValue.toLowerCase() === "true";
    return (
      <div>
        <div
          tabIndex={invalid ? -1 : undefined}
          className={`flex min-h-11 flex-col justify-center gap-1 ${
            hideLabel
              ? invalid
                ? "ds-eval-invalid rounded-lg border p-2.5"
                : ""
              : cardClass(invalid, invalid)
          }`}
        >
          <AppCheckbox
            label={required && labelText ? `${labelText} *` : labelText || "Chọn"}
            value={checked}
            isDisabled={!editable}
            onChange={(next) => onChange(next)}
          />
          {hideLabel && invalid ? (
            <span className="text-xs text-error">Trường này bắt buộc nhập.</span>
          ) : null}
        </div>
        {renderFieldError(invalid)}
      </div>
    );
  }

  if (fieldType === "radio") {
    return (
      <div>
        <div
          tabIndex={invalid ? -1 : undefined}
          className={
            hideLabel
              ? showError
                ? "ds-eval-invalid rounded-lg border border-[var(--eval-error-border)] p-3"
                : undefined
              : cardClass(showError, invalid)
          }
        >
          <div
            className={
              showError
                ? "[&_legend]:text-sm [&_legend]:font-semibold [&_legend]:text-[var(--eval-error-ink)]"
                : "[&_legend]:text-sm [&_legend]:font-semibold [&_legend]:text-[var(--eval-field-title)]"
            }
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
              error={hideLabel && showError ? "Vui lòng chọn một giá trị." : undefined}
              onChange={(next) => onChange(next)}
            />
          </div>
        </div>
        {renderFieldError(showError)}
      </div>
    );
  }

  if (fieldType === "select" && options.length > 0) {
    const selectedLabel =
      options.find((opt) => opt.value === displayValue)?.label ?? displayValue;
    return (
      <div>
        <div
          tabIndex={invalid ? -1 : undefined}
          className={hideLabel ? invalidWrapClass : cardClass(showError, invalid)}
        >
          {renderFieldHeading(showError)}
          {!editable ? (
            renderReadOnlyBox(selectedLabel)
          ) : (
            <AppSelect
              label={labelText || "Lựa chọn"}
              isLabelHidden
              options={options}
              value={displayValue}
              isDisabled={!editable}
              isRequired={required}
              error={hideLabel && showError ? "Vui lòng chọn một giá trị." : undefined}
              onChange={(next) => onChange(next)}
            />
          )}
        </div>
        {renderFieldError(showError)}
      </div>
    );
  }

  if (fieldType === "textarea" || fieldType === "textbox") {
    return (
      <div>
        <div
          tabIndex={invalid ? -1 : undefined}
          className={hideLabel ? invalidWrapClass : cardClass(showError, invalid)}
        >
          {renderFieldHeading(showError)}
          {!editable ? (
            renderReadOnlyBox(displayValue)
          ) : (
            <AppTextArea
              label={labelText || "Nội dung"}
              isLabelHidden
              rows={field.lines && field.lines > 0 ? field.lines : 3}
              autoResize
              value={displayValue}
              isDisabled={!editable}
              isRequired={required}
              error={hideLabel && showError ? "Trường này bắt buộc nhập." : undefined}
              onChange={(next) => onChange(next)}
            />
          )}
        </div>
        {renderFieldError(showError)}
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
      <div>
        <div
          tabIndex={invalid ? -1 : undefined}
          className={hideLabel ? invalidWrapClass : cardClass(showError || outOfRange, invalid)}
          onBlur={() => {
            if (maxValue != null && numValue != null && outOfRange) {
              onChange(String(Math.max(0, Math.min(maxValue, numValue))));
            }
          }}
        >
          {renderFieldHeading(showError || outOfRange)}
          {!editable ? (
            renderReadOnlyBox(
              fieldType === "currency" && numValue != null
                ? `${currencyFmt.format(numValue)} VNĐ`
                : displayValue,
              true,
            )
          ) : (
            <AppNumberInput
              label={labelText || "Giá trị"}
              isLabelHidden
              min={maxValue != null ? 0 : undefined}
              max={maxValue}
              step={0.01}
              value={numValue}
              isDisabled={!editable}
              isRequired={required}
              error={
                hideLabel
                  ? invalid
                    ? "Trường này bắt buộc nhập."
                    : outOfRange
                      ? `Giá trị hợp lệ từ 0 đến ${maxValue}.`
                      : undefined
                  : undefined
              }
              onChange={(next) => {
                onChange(next == null ? "" : String(next));
              }}
            />
          )}
        </div>
        {renderFieldError(
          showError || outOfRange,
          outOfRange ? `Giá trị hợp lệ từ 0 đến ${maxValue}.` : undefined,
        )}
      </div>
    );
  }

  if (fieldType === "date") {
    return (
      <div>
        <div
          tabIndex={invalid ? -1 : undefined}
          className={hideLabel ? invalidWrapClass : cardClass(showError, invalid)}
        >
          {renderFieldHeading(showError)}
          {!editable ? (
            renderReadOnlyBox(displayValue)
          ) : (
            <AppDateInput
              label={labelText || "Ngày"}
              isLabelHidden
              value={displayValue}
              isDisabled={!editable}
              isRequired={required}
              hasClear={editable}
              error={hideLabel && showError ? "Trường này bắt buộc nhập." : undefined}
              onChange={(next) => onChange(next)}
            />
          )}
        </div>
        {renderFieldError(showError)}
      </div>
    );
  }

  return (
    <div>
      <div
        tabIndex={invalid ? -1 : undefined}
        className={hideLabel ? invalidWrapClass : cardClass(showError, invalid)}
      >
        {renderFieldHeading(showError)}
        {!editable ? (
          renderReadOnlyBox(displayValue)
        ) : (
          <AppTextInput
            label={labelText || "Thông tin"}
            isLabelHidden
            value={displayValue}
            isDisabled={!editable}
            isRequired={required}
            error={hideLabel && showError ? "Trường này bắt buộc nhập." : undefined}
            onChange={(next) => onChange(next)}
          />
        )}
      </div>
      {renderFieldError(showError)}
    </div>
  );
}
