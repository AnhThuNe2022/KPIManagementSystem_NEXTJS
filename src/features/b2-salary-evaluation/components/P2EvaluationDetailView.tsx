"use client";

import React from "react";
import { KpiReadOnlyDetailView } from "@/features/evaluation/components/detail/KpiReadOnlyDetailView";
import { b2SalaryApi } from "../services/b2SalaryApi";

export function P2EvaluationDetailView({ id }: { id: string }) {
  return (
    <KpiReadOnlyDetailView
      id={id}
      eyebrow="Chi tiết đánh giá P2"
      fallbackTitle="Đánh giá lương P2"
      fallbackBackHref="/b2-salary-evaluation"
      loadErrorMessage="Không tải được chi tiết đánh giá lương P2."
      loadKeyPrefix="p2-readonly"
      enableTimeline={false}
      defaultShowTimeline={false}
      dockMetaLabel="Xem đánh giá P2"
      dockAriaLabel="Thanh thao tác xem đánh giá P2"
      fetchEvaluation={(evalId, signal) => b2SalaryApi.getP2EvaluationDetail(evalId, signal)}
      fetchDefinition={(evalId, _evalData, signal) =>
        b2SalaryApi.getP2FormDefinitions(evalId, signal)
      }
      renderHeaderBadges={(evaluation) => {
        const periodLabel = evaluation.periodName?.trim() || evaluation.period?.trim();
        return (
          <>
            <span className="inline-flex items-center rounded-full border border-[var(--ribbon-blue-border)] bg-[var(--ribbon-blue-bg)] px-2.5 py-0.5 text-xs font-bold text-[var(--ribbon-blue-ink)]">
              P2
            </span>
            {periodLabel ? (
              <span className="inline-flex items-center rounded-full border border-[var(--ribbon-purple-border)] bg-[var(--ribbon-purple-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ribbon-purple-ink)]">
                {periodLabel}
              </span>
            ) : null}
          </>
        );
      }}
    />
  );
}

