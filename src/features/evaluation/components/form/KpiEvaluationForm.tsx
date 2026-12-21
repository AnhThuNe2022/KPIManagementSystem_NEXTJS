"use client";

import React, { useCallback, useEffect, useMemo } from "react";
import type {
  FormDefinitionDto,
  FormFieldDto,
  FormSectionDto,
  KPIEvaluationDto,
  ReviewerFieldValue,
} from "../../types";
import {
  checkboxGroups,
  fieldStorageKey,
  formFieldValue,
  isRepeatField,
  isTableField,
  mergeTableValues,
  parseReviewers,
  parseStoredTableValue,
  sectionType,
} from "../../utils/kpiFormParsers";
import { computeManagerItemScore, computeSelfItemScore } from "../../utils/kpiFormScoring";
import { KpiCompletionSection } from "./KpiCompletionSection";
import { KpiDynamicField } from "./KpiDynamicField";
import { KpiSummarySection } from "./KpiSummarySection";
import { KpiWorkSection } from "./KpiWorkSection";

export function KpiEvaluationForm({
  definitions,
  evaluation,
  reloadKey = 0,
  editable = false,
  onEvaluationChange,
  validationErrors = [],
  mode = "self",
}: {
  definitions: FormDefinitionDto[];
  evaluation: KPIEvaluationDto;
  reloadKey?: number;
  editable?: boolean;
  onEvaluationChange?: (evaluation: KPIEvaluationDto) => void;
  validationErrors?: string[];
  mode?: "self" | "manager";
}) {
  const invalidSet = useMemo(() => new Set(validationErrors), [validationErrors]);
  const choiceGroups = useMemo(() => checkboxGroups(definitions), [definitions]);

  useEffect(() => {
    if (validationErrors.length === 0) return;
    const first = document.querySelector<HTMLElement>(".ds-eval-invalid");
    if (first) {
      first.focus();
      first.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [validationErrors]);

  const orderedSections = useMemo(() => {
    const all: FormSectionDto[] = [];
    for (const def of definitions) {
      const sorted = [...(def.sections ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      all.push(...sorted);
    }
    return all;
  }, [definitions]);

  const reviewerNames = useMemo(() => {
    const names = new Map<number, string>();
    for (const section of orderedSections) {
      for (const { reviewerFieldValue: reviewer } of section.fields ?? []) {
        if (reviewer?.userOrganizationId && reviewer.userOrganizationName?.trim()) {
          names.set(reviewer.userOrganizationId, reviewer.userOrganizationName.trim());
        }
      }
    }
    return names;
  }, [orderedSections]);

  const updateExtra = useCallback(
    (field: FormFieldDto, nextVal: unknown, replaceTable = false) => {
      if (!onEvaluationChange) return;
      const key = fieldStorageKey(field);
      if (!key) return;
      const tableField = isTableField(field);
      const nextExtra = { ...(evaluation.extraData ?? {}) };

      if (isRepeatField(field) && field.reviewerFieldValue) {
        const ctx = field.reviewerFieldValue;
        const reviewers = parseReviewers(nextExtra[key]);
        const idx = reviewers.findIndex(
          (entry) =>
            entry.stepId === ctx.stepId &&
            (!tableField ||
              !ctx.userOrganizationId ||
              entry.userOrganizationId === ctx.userOrganizationId),
        );
        const current: ReviewerFieldValue = idx >= 0 ? { ...reviewers[idx] } : { ...ctx };

        if (tableField) {
          const incoming = parseStoredTableValue(nextVal);
          current.value = replaceTable
            ? incoming
            : mergeTableValues(parseStoredTableValue(current.value), incoming);
        } else {
          current.value = nextVal == null ? null : String(nextVal);
        }

        if (idx >= 0) reviewers[idx] = current;
        else reviewers.push(current);
        nextExtra[key] = reviewers;
      } else if (tableField) {
        const incoming = parseStoredTableValue(nextVal);
        nextExtra[key] = replaceTable
          ? incoming
          : mergeTableValues(parseStoredTableValue(nextExtra[key]), incoming);
      } else {
        nextExtra[key] = nextVal;
        if (nextVal === true) {
          const group = choiceGroups.find((choices) => choices.includes(field));
          for (const choice of group ?? []) {
            const otherKey = fieldStorageKey(choice);
            if (otherKey !== key) nextExtra[otherKey] = false;
          }
        }
      }

      onEvaluationChange({ ...evaluation, extraData: nextExtra });
    },
    [choiceGroups, evaluation, onEvaluationChange],
  );

  const updateItem = useCallback(
    (itemId: number, actualValue: number | null) => {
      if (!onEvaluationChange) return;
      onEvaluationChange({
        ...evaluation,
        items: (evaluation.items ?? []).map((item) => {
          if (item.id !== itemId) return item;
          const score = computeSelfItemScore(item, actualValue);
          return { ...item, actualValue, score };
        }),
      });
    },
    [evaluation, onEvaluationChange],
  );

  const updateManagerItem = useCallback(
    (itemId: number, managerActualValue: number | null) => {
      if (!onEvaluationChange) return;
      onEvaluationChange({
        ...evaluation,
        items: (evaluation.items ?? []).map((item) => {
          if (item.id !== itemId) return item;
          const managerScore =
            managerActualValue == null || item.weight == null
              ? 0
              : computeManagerItemScore({ ...item, managerActualValue, managerScore: null });
          return { ...item, managerActualValue, managerScore };
        }),
      });
    },
    [evaluation, onEvaluationChange],
  );

  if (orderedSections.length === 0) {
    return <p className="text-sm text-secondary">Biểu mẫu chưa có nội dung.</p>;
  }

  return (
    <div className="space-y-5">
      {orderedSections.map((section, idx) => {
        const kind = sectionType(section);
        const sortedFields = [...(section.fields ?? [])].sort(
          (a, b) => (a.order ?? 0) - (b.order ?? 0),
        );

        return (
          <section key={`${section.id}-${idx}`} className="ds-eval-card p-4 sm:p-5">
            <div className="mb-4 flex items-start gap-3 border-b border-border pb-3">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--eval-section-badge-bg)] text-sm font-bold tabular-nums text-[var(--eval-section-badge-ink)] shadow-xs">
                {idx + 1}
              </span>
              <h2 className="pt-1 text-base font-bold uppercase tracking-wide text-[var(--eval-section-title)]">
                {section.title}
              </h2>
            </div>

            {kind === "work" ? (
              <KpiWorkSection
                evaluation={evaluation}
                reviewerNames={reviewerNames}
                reloadKey={reloadKey}
                editable={editable}
                mode={mode}
                invalidSet={invalidSet}
                onUpdateItem={updateItem}
                onUpdateManagerItem={updateManagerItem}
              />
            ) : kind === "summary" ? (
              <KpiSummarySection evaluation={evaluation} mode={mode} />
            ) : kind === "completion" ? (
              <KpiCompletionSection
                section={section}
                fields={sortedFields}
                evaluation={evaluation}
                editable={editable}
                invalidSet={invalidSet}
                onUpdateField={updateExtra}
              />
            ) : (
              <div className="space-y-4">
                {sortedFields.map((field) => (
                  <KpiDynamicField
                    key={`${field.id}-${field.key ?? ""}`}
                    field={field}
                    value={formFieldValue(field, evaluation)}
                    editable={editable && field.isVisible !== false}
                    invalidSet={invalidSet}
                    onChange={(next, replace) => updateExtra(field, next, replace)}
                  />
                ))}
              </div>
            )}
          </section>
        );
      })}
      {validationErrors.length > 0 ? (
        <p className="sr-only" role="alert">
          Có {validationErrors.length} trường bắt buộc cần được hoàn tất.
        </p>
      ) : null}
    </div>
  );
}
