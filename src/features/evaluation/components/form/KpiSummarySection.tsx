"use client";

import React, { useMemo } from "react";
import type { KPIEvaluationDto } from "../../types";
import { evalNumberFmt, evaluationScore } from "../../utils/kpiFormScoring";

export function KpiSummarySection({
  evaluation,
  mode,
}: {
  evaluation: KPIEvaluationDto;
  mode: "self" | "manager";
}) {
  const rules = useMemo(
    () =>
      [...(evaluation.listKpiEvaluationRuleRows ?? [])].sort(
        (a, b) => (a.priority ?? 0) - (b.priority ?? 0),
      ),
    [evaluation.listKpiEvaluationRuleRows],
  );

  const score = useMemo(() => evaluationScore(evaluation, mode), [evaluation, mode]);

  const matchedRule = useMemo(
    () =>
      rules.find((rule) => {
        const minOk =
          rule.minScore == null ||
          (rule.minOperator === ">" ? score > rule.minScore : score >= rule.minScore);
        const maxOk =
          rule.maxScore == null ||
          (rule.maxOperator === "<" ? score < rule.maxScore : score <= rule.maxScore);
        return minOk && maxOk;
      }) ?? null,
    [rules, score],
  );

  if (rules.length === 0) {
    return <p className="text-sm text-secondary">Chưa có thang kết quả đánh giá.</p>;
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      <div
        role="table"
        aria-label="Bảng quy đổi hệ số hoàn thành"
        className="text-xs sm:text-sm"
      >
        <div role="rowgroup">
          <div
            role="row"
            className="grid grid-cols-3 bg-[var(--eval-group-bg)] text-center font-bold text-[var(--eval-group-ink)]"
          >
            <div role="columnheader" className="px-2 py-2.5 sm:px-3 sm:py-3">
              Điểm đánh giá
            </div>
            <div
              role="columnheader"
              className="border-l border-[var(--eval-group-border)] px-2 py-2.5 sm:px-3 sm:py-3"
            >
              Hệ số hoàn thành
            </div>
            <div
              role="columnheader"
              className="border-l border-[var(--eval-group-border)] px-2 py-2.5 sm:px-3 sm:py-3"
            >
              KQ đánh giá
            </div>
          </div>
        </div>

        <div role="rowgroup">
          <div role="row" className="grid grid-cols-3">
            <div role="cell" className="col-span-2 divide-y divide-border">
              {rules.map((rule, idx) => {
                const isMatched = matchedRule === rule;
                return (
                  <div
                    key={`${rule.priority}-${idx}`}
                    className={`grid grid-cols-2 items-center ${
                      isMatched ? "bg-[var(--eval-total-bg)] font-semibold" : ""
                    }`}
                  >
                    <div
                      className={`min-w-0 break-words px-2 py-2 sm:px-3 ${
                        isMatched ? "text-[var(--eval-section-title)]" : "text-primary"
                      }`}
                    >
                      {rule.scoreRangeText}
                    </div>
                    <div
                      className={`min-w-0 break-words px-2 py-2 text-center sm:px-3 ${
                        isMatched ? "text-[var(--eval-section-title)]" : "text-primary"
                      }`}
                    >
                      {rule.resultText}
                    </div>
                  </div>
                );
              })}
            </div>
            <div
              role="cell"
              className="flex items-center justify-center break-words border-l border-border bg-[var(--eval-total-bg)] px-2 py-2 text-center text-base font-bold text-[var(--eval-section-title)] sm:px-3"
            >
              {matchedRule?.resultText || "—"}
            </div>
          </div>
        </div>
      </div>

      <p className="border-t-2 border-[var(--eval-field-border)] bg-[var(--eval-total-bg)] px-3 py-2.5 text-right text-xs font-bold text-primary sm:py-3 sm:text-sm">
        Tổng điểm đánh giá:{" "}
        <span className="text-base tabular-nums text-[var(--eval-section-title)]">
          {evalNumberFmt.format(score)}
        </span>
      </p>
    </div>
  );
}
