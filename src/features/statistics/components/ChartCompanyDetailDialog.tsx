"use client";

import React, { useMemo, useState } from "react";
import { BarChart3, PieChart } from "lucide-react";
import {
  AppButton,
  AppSearchInput,
  CompanyChip,
  DetailDialog,
  StatusFilterTabs,
  TagBadge,
} from "@/components/ds";
import { OTHERS_SERIES_COLOR } from "../constants";
import type { CompanyDetailRow, DetailPresenceFilter } from "../types";
import { filterCompanyDetailRows } from "../utils/analytics";
import { formatPercent, formatStatNumber } from "../utils/formatters";

export interface ChartDetailCategoryTab {
  key: string;
  label: string;
  count: number;
}

interface ChartCompanyDetailDialogProps {
  open: boolean;
  accent: "blue" | "purple";
  title: string;
  allTabLabel: string;
  allCount: number;
  categories: ChartDetailCategoryTab[];
  selectedCategoryKey: string | null;
  onSelectCategory: (key: string | null) => void;
  rows: CompanyDetailRow[];
  onClose: () => void;
}

const ALL_CATEGORY_VALUE = "__all__";

export function ChartCompanyDetailDialog({
  open,
  accent,
  title,
  allTabLabel,
  allCount,
  categories,
  selectedCategoryKey,
  onSelectCategory,
  rows,
  onClose,
}: ChartCompanyDetailDialogProps) {
  const [presenceFilter, setPresenceFilter] = useState<DetailPresenceFilter>("all");
  const [companySearch, setCompanySearch] = useState("");

  const handleClose = () => {
    setPresenceFilter("all");
    setCompanySearch("");
    onClose();
  };

  const activeCategory = useMemo(
    () => categories.find((c) => c.key === selectedCategoryKey) ?? null,
    [categories, selectedCategoryKey],
  );
  const activeCount = activeCategory ? activeCategory.count : allCount;
  const activeLabel = activeCategory ? activeCategory.label : allTabLabel;

  const filtered = useMemo(
    () => filterCompanyDetailRows(rows, presenceFilter, companySearch),
    [rows, presenceFilter, companySearch],
  );

  const maxDetailCount = useMemo(
    () => filtered.items.reduce((max, row) => Math.max(max, row.count), 0),
    [filtered.items],
  );

  const tabItems = useMemo(
    () => [
      { value: ALL_CATEGORY_VALUE, label: "Tất cả", count: allCount, tone: "blue" as const },
      ...categories.map((cat) => ({
        value: cat.key,
        label: cat.label,
        count: cat.count,
        tone: "blue" as const,
      })),
    ],
    [allCount, categories],
  );

  const defaultBarColor = accent === "blue" ? "var(--color-accent)" : "var(--ribbon-purple-dot)";
  const presenceIndex = presenceFilter === "all" ? 0 : presenceFilter === "active" ? 1 : 2;

  return (
    <DetailDialog
      isOpen={open}
      onOpenChange={(next) => {
        if (!next) handleClose();
      }}
      title={
        <span className="inline-flex items-center gap-2">
          {accent === "blue" ? (
            <BarChart3 className="h-5 w-5 text-accent" aria-hidden="true" />
          ) : (
            <PieChart className="h-5 w-5 text-purple-vivid" aria-hidden="true" />
          )}
          <span>{title}</span>
        </span>
      }
      subtitle={`${activeLabel} · ${formatStatNumber(activeCount)} phiếu`}
      width={780}
      footer={<AppButton label="Đóng" variant="primary" onClick={handleClose} />}
    >
      <div className="flex flex-col gap-3.5 py-1">
        <div className="overflow-x-auto pb-0.5">
          <StatusFilterTabs
            label="Lọc theo nhóm"
            size="sm"
            value={selectedCategoryKey ?? ALL_CATEGORY_VALUE}
            onChange={(val) => onSelectCategory(val === ALL_CATEGORY_VALUE ? null : val)}
            items={tabItems}
          />
        </div>

        {/* Presence filter + search */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div
            className="group/pres relative inline-grid shrink-0 grid-cols-3 rounded-[10px] border border-border bg-[var(--color-background-muted)] p-[3px]"
            data-active-index={presenceIndex}
            role="group"
            aria-label="Lọc tình trạng phát sinh"
          >
            <span
              className="pointer-events-none absolute top-[3px] bottom-[3px] left-[3px] w-[calc((100%-6px)/3)] rounded-[7px] border border-border bg-card shadow-[0_1px_3px_-1px_var(--shell-shadow-soft)] transition-transform duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-data-[active-index=1]/pres:translate-x-full group-data-[active-index=2]/pres:translate-x-[200%]"
              aria-hidden="true"
            />
            <button
              type="button"
              aria-pressed={presenceFilter === "all"}
              data-active={presenceFilter === "all" ? "true" : "false"}
              onClick={() => setPresenceFilter("all")}
              className="relative z-[1] inline-flex cursor-pointer items-center justify-center gap-[5px] whitespace-nowrap rounded-[7px] border-0 bg-transparent px-2.5 py-[5px] text-xs font-semibold leading-[1.25] text-secondary transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-accent)] data-[active=true]:text-primary"
            >
              Tất cả ({filtered.allCount})
            </button>
            <button
              type="button"
              aria-pressed={presenceFilter === "active"}
              data-active={presenceFilter === "active" ? "true" : "false"}
              onClick={() => setPresenceFilter("active")}
              className="relative z-[1] inline-flex cursor-pointer items-center justify-center gap-[5px] whitespace-nowrap rounded-[7px] border-0 bg-transparent px-2.5 py-[5px] text-xs font-semibold leading-[1.25] text-secondary transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-accent)] data-[active=true]:text-primary"
            >
              Có phát sinh ({filtered.activeCount})
            </button>
            <button
              type="button"
              aria-pressed={presenceFilter === "zero"}
              data-active={presenceFilter === "zero" ? "true" : "false"}
              onClick={() => setPresenceFilter("zero")}
              className="relative z-[1] inline-flex cursor-pointer items-center justify-center gap-[5px] whitespace-nowrap rounded-[7px] border-0 bg-transparent px-2.5 py-[5px] text-xs font-semibold leading-[1.25] text-secondary transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-accent)] data-[active=true]:text-primary"
            >
              Không có gì ({filtered.zeroCount})
            </button>
          </div>

          <div className="w-full sm:w-64">
            <AppSearchInput
              label="Tìm tên hoặc mã công ty"
              placeholder="Tìm tên hoặc mã công ty…"
              value={companySearch}
              onChange={setCompanySearch}
              size="sm"
            />
          </div>
        </div>

        {/* Company rows list */}
        {filtered.items.length === 0 ? (
          <div className="rounded-xl border border-border bg-muted/25 px-4 py-8 text-center text-sm text-secondary">
            Không có công ty nào khớp điều kiện lọc hiện tại.
          </div>
        ) : (
          <div className="flex max-h-[52dvh] flex-col divide-y divide-border overflow-y-auto rounded-xl border border-border bg-surface">
            {filtered.items.map((row) => {
              const barColor =
                row.color === OTHERS_SERIES_COLOR ? defaultBarColor : row.color;
              const scale =
                row.hasData && maxDetailCount > 0
                  ? Math.max(0.03, row.count / maxDetailCount)
                  : 0;

              return (
                <div
                  key={row.company.id}
                  data-empty={row.hasData ? "false" : "true"}
                  className="flex flex-col gap-2.5 bg-card px-3 py-2.5 transition-[background-color,opacity] duration-150 sm:flex-row sm:items-center sm:justify-between sm:gap-3.5 data-[empty=true]:bg-[var(--color-background-muted)] data-[empty=true]:opacity-[0.64]"
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: barColor }}
                        aria-hidden="true"
                      />
                      <CompanyChip
                        companyCode={row.company.code}
                        companyName={row.company.name}
                        size="sm"
                      />
                      {row.company.name && row.company.name !== row.company.code ? (
                        <span
                          className="min-w-0 truncate text-sm text-secondary"
                          title={row.company.name}
                        >
                          {row.company.name}
                        </span>
                      ) : null}
                    </div>

                    {selectedCategoryKey === null && row.breakdown.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5 pl-4">
                        {row.breakdown.map((b) => (
                          <span
                            key={b.label}
                            className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-secondary"
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: b.color }}
                              aria-hidden="true"
                            />
                            <span>{b.label}:</span>
                            <strong className="tabular-nums text-primary">
                              {formatStatNumber(b.count)}
                            </strong>
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex w-full shrink-0 items-center gap-3 sm:w-56">
                    <div
                      className="h-2 flex-1 overflow-hidden rounded-full bg-track"
                      aria-hidden="true"
                    >
                      {row.hasData ? (
                        <div
                          className="h-full w-full origin-left rounded-full transition-transform duration-300"
                          style={{
                            transform: `scaleX(${scale})`,
                            backgroundColor: barColor,
                          }}
                        />
                      ) : null}
                    </div>
                    {row.hasData ? (
                      <div className="min-w-[82px] text-right tabular-nums">
                        <strong className="text-sm font-bold text-primary">
                          {formatStatNumber(row.count)}
                        </strong>{" "}
                        <span className="text-xs text-secondary">
                          ({formatPercent(row.sharePct)})
                        </span>
                      </div>
                    ) : (
                      <div className="min-w-[82px] text-right">
                        <TagBadge label="0 · Chưa có" tone="neutral" />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DetailDialog>
  );
}
