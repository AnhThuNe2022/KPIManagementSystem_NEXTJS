"use client";

import React from "react";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { useListFocus } from "@astryxdesign/core/hooks";
import { Building2, Calendar, Clock, XCircle } from "lucide-react";
import {
  AppButton,
  AppCheckbox,
  CompanyChip,
  EvaluationStatusBadge,
  TagBadge,
} from "@/components/ds";
import { formatDate, formatScore, getInitials } from "@/lib/format/formatters";
import type { PendingEvaluationDto } from "../types";

function hashAvatarTone(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % 6;
}

export function rowSelectionKey(item: PendingEvaluationDto): string {
  return `${item.id}:${item.stepId}`;
}

export interface PendingQueueListProps {
  items: PendingEvaluationDto[];
  totalItems: number;
  rejectedCount: number;
  queueFilter: "all" | "rejected";
  onQueueFilterChange: (next: "all" | "rejected") => void;
  activeItem: PendingEvaluationDto | null;
  selectedKeys: Set<string>;
  allVisibleSelected: boolean;
  someVisibleSelected: boolean;
  onToggleSelectAll: (checked: boolean) => void;
  onToggleSelectOne: (key: string, checked: boolean) => void;
  onClearSelection: () => void;
  onBulkReject: () => void;
  onSelectItem: (key: string) => void;
}

export function PendingQueueList({
  items,
  totalItems,
  rejectedCount,
  queueFilter,
  onQueueFilterChange,
  activeItem,
  selectedKeys,
  allVisibleSelected,
  someVisibleSelected,
  onToggleSelectAll,
  onToggleSelectOne,
  onClearSelection,
  onBulkReject,
  onSelectItem,
}: PendingQueueListProps) {
  const {
    listRef,
    handleKeyDown: handleListKeyDown,
    handleFocus: handleListFocus,
  } = useListFocus<HTMLUListElement>({
    itemSelector: '[role="option"]',
    orientation: "vertical",
    hasRovingTabIndex: true,
  });

  const selectedCount = items.reduce(
    (acc, item) => (selectedKeys.has(rowSelectionKey(item)) ? acc + 1 : acc),
    0,
  );

  return (
    <section
      aria-label="Hàng chờ duyệt"
      className="ds-inbox-panel flex flex-col overflow-hidden @[980px]/pending:h-[min(calc(100dvh-220px),680px)]"
    >
      {/* Queue Header */}
      <div className="ds-eval-list-head flex shrink-0 flex-col gap-2 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <AppCheckbox
              label="Chọn tất cả hồ sơ trên trang"
              isLabelHidden
              value={
                allVisibleSelected
                  ? true
                  : someVisibleSelected
                    ? "indeterminate"
                    : false
              }
              onChange={onToggleSelectAll}
            />
            <span className="text-xs font-bold text-primary">Hàng chờ duyệt</span>
            <TagBadge label={String(totalItems)} tone="neutral" />
          </div>

          {rejectedCount > 0 ? (
            <SegmentedControl
              label="Lọc hàng chờ"
              size="sm"
              value={queueFilter}
              onChange={(next) =>
                onQueueFilterChange(next === "rejected" ? "rejected" : "all")
              }
            >
              <SegmentedControlItem value="all" label="Tất cả" />
              <SegmentedControlItem
                value="rejected"
                label={`Trả lại (${rejectedCount})`}
              />
            </SegmentedControl>
          ) : null}
        </div>

        {/* Inline Bulk Action Strip when >=1 item is checked */}
        {selectedCount > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2 ds-fade-in">
            <span className="text-xs font-semibold text-primary">
              Đã chọn <span className="tabular-nums">{selectedCount}</span> hồ sơ
            </span>
            <div className="flex items-center gap-1.5">
              <AppButton
                label="Bỏ chọn"
                variant="secondary"
                size="sm"
                onClick={onClearSelection}
              />
              <AppButton
                label={`Từ chối (${selectedCount})`}
                variant="destructive"
                size="sm"
                icon={<XCircle className="h-3.5 w-3.5" />}
                onClick={onBulkReject}
              />
            </div>
          </div>
        ) : null}
      </div>

      {/* Queue Rows with WAI-ARIA listbox roving tabindex */}
      <ul
        ref={listRef}
        role="listbox"
        aria-label="Danh sách nhân sự chờ duyệt"
        onKeyDown={handleListKeyDown}
        onFocus={handleListFocus}
        className="min-h-0 flex-1 divide-y divide-border overflow-y-auto overscroll-contain"
      >
        {items.map((row) => {
          const key = rowSelectionKey(row);
          const isActive = activeItem ? rowSelectionKey(activeItem) === key : false;
          const isChecked = selectedKeys.has(key);
          const displayName = row.userName?.trim() || "Chưa có tên";
          const tone = hashAvatarTone(`${displayName}:${row.sysTemCode ?? row.userCode ?? ""}`);

          return (
            <li
              key={key}
              role="option"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              data-active={isActive ? "true" : undefined}
              data-rejected={row.isRejected ? "true" : undefined}
              onClick={() => onSelectItem(key)}
              onKeyDown={(event) => {
                if (
                  (event.key === "Enter" || event.key === " ") &&
                  event.target === event.currentTarget
                ) {
                  event.preventDefault();
                  onSelectItem(key);
                }
              }}
              className="ds-inbox-item flex cursor-pointer items-start gap-2.5 px-4 py-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
            >
              {/* Checkbox (click/Enter/Space stops propagation so ticking doesn't hijack view) */}
              <div
                className="mt-1 shrink-0"
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => event.stopPropagation()}
              >
                <AppCheckbox
                  label={`Chọn hồ sơ của ${displayName}`}
                  isLabelHidden
                  value={isChecked}
                  onChange={(checked) => onToggleSelectOne(key, checked)}
                />
              </div>

              {/* Gradient Initials Avatar */}
              <span
                className="ds-avatar-grad mt-0.5 h-9 w-9 shrink-0 text-xs"
                data-tone={tone}
                aria-hidden="true"
              >
                {getInitials(displayName)}
              </span>

              {/* Crisp 3-Line Queue Summary */}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <span
                    className="truncate text-sm font-bold leading-snug text-primary"
                    title={displayName}
                  >
                    {displayName}
                  </span>
                  {row.selfScore !== null && row.selfScore !== undefined ? (
                    <span className="ds-inbox-score-pill shrink-0">
                      {formatScore(row.selfScore)} đ
                    </span>
                  ) : null}
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-secondary">
                  {row.companyCode ? (
                    <CompanyChip companyCode={row.companyCode} size="sm" />
                  ) : null}
                  {row.departmentName ? (
                    <span
                      className="inline-flex min-w-0 items-center gap-1 truncate"
                      title={row.departmentName}
                    >
                      <Building2 className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
                      <span className="truncate">{row.departmentName}</span>
                    </span>
                  ) : null}
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] text-secondary">
                    {row.periodLabel ? (
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Calendar className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
                        <span>{row.periodLabel}</span>
                      </span>
                    ) : null}
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
                      <span>{formatDate(row.submittedDate)}</span>
                    </span>
                  </div>

                  <EvaluationStatusBadge
                    status={row.status}
                    isRejected={row.isRejected}
                    displayLabel={row.isRejected ? "Bị trả lại" : undefined}
                    compact
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
