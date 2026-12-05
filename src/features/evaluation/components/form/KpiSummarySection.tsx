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
    <div className="overflow-x-auto rounded-lg border border-border bg-surface">
      <div
        role="table"
        aria-label="Bảng quy đổi hệ số hoàn thành"
        className="min-w-[620px] text-sm"
      >
        <div role="rowgroup">
          <div
            role="row"
            className="ds-eval-matrix-head grid grid-cols-3 border-b border-border text-center font-semibold text-primary"
          >
            <div role="columnheader" className="px-3 py-3">
              Điểm đánh giá
            </div>
            <div role="columnheader" className="px-3 py-3">
              Hệ số hoàn thành
            </div>
            <div role="columnheader" className="px-3 py-3">
              KQ đánh giá
            </div>
          </div>
        </div>

        <div role="rowgroup">
          <div role="row" className="grid grid-cols-3">
            <div role="cell" className="col-span-2 divide-y divide-border">
              {rules.map((rule, idx) => (
                <div
                  key={`${rule.priority}-${idx}`}
                  className="grid grid-cols-2 items-center"
                >
                  <div className="px-3 py-2 text-primary">{rule.scoreRangeText}</div>
                  <div className="px-3 py-2 text-center text-primary">{rule.resultText}</div>
                </div>
              ))}
            </div>
            <div
              role="cell"
              className="flex items-center justify-center border-l border-border px-3 py-2 text-center font-bold text-primary"
            >
              {matchedRule?.resultText || "—"}
            </div>
          </div>
        </div>
      </div>

      <p className="ds-eval-matrix-head border-t border-border px-3 py-3 text-right text-sm font-semibold text-primary">
        Tổng điểm đánh giá:{" "}
        <span className="tabular-nums">{evalNumberFmt.format(score)}</span>
      </p>
    </div>
  );
}
