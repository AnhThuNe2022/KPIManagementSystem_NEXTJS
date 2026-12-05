"use client";

import React from "react";
import { BarChart3 } from "lucide-react";
import { TagBadge } from "@/components/ds";
import type { ScoreTierMeta } from "../types";
import { formatScore } from "../utils";

interface KpiReportSummaryStripProps {
  total: number | null;
  itemCount: number;
  avgScore: number | null;
  avgCount: number | null;
  uniqueUnits: number;
  pageAvgScoreTier: ScoreTierMeta | null;
  hasPendingChanges: boolean;
  scopeSummary: string;
}

export function KpiReportSummaryStrip({
  total,
  itemCount,
  avgScore,
  avgCount,
  uniqueUnits,
  pageAvgScoreTier,
  hasPendingChanges,
  scopeSummary,
}: KpiReportSummaryStripProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 shadow-sm">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <div className="flex shrink-0 items-center gap-2">
          <BarChart3 className="h-4 w-4 text-accent" aria-hidden="true" />
          <span className="text-sm font-semibold text-primary">Báo cáo KPI</span>
          {total !== null ? (
            <TagBadge label={`${total.toLocaleString("vi-VN")} nhân sự`} tone="blue" />
          ) : null}
        </div>

        {itemCount > 0 ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-l border-border pl-3 text-xs tabular-nums text-secondary">
            <span>
              Điểm TB trang:{" "}
              <strong
                className={`font-bold ${
                  pageAvgScoreTier ? pageAvgScoreTier.textClass : "text-primary"
                }`}
              >
                {avgScore !== null ? formatScore(avgScore) : "—"}
              </strong>
              {pageAvgScoreTier ? (
                <span className="ml-1 text-secondary">({pageAvgScoreTier.label})</span>
              ) : null}
            </span>
            <span>
              Số kỳ TB:{" "}
              <strong className="font-semibold text-primary">
                {avgCount !== null ? avgCount.toFixed(1) : "—"}
              </strong>
            </span>
            <span>
              Đơn vị:{" "}
              <strong className="font-semibold text-primary">{uniqueUnits} công ty</strong>
            </span>
          </div>
        ) : null}
      </div>
      <span className="max-w-full truncate text-xs text-secondary" title={scopeSummary}>
        {hasPendingChanges ? "Bộ lọc đã thay đổi — bấm Lọc để cập nhật." : scopeSummary}
      </span>
    </div>
  );
}
