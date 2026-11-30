"use client";

import React from "react";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { useListFocus } from "@astryxdesign/core/hooks";
import { Building2, Calendar, XCircle } from "lucide-react";
import {
  AppButton,
  AppCheckbox,
  AppSelect,
  CompanyChip,
  EvaluationStatusBadge,
  TagBadge,
  type SelectOption,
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
  sortBy?: string;
  sortOptions?: SelectOption[];
  onSortChange?: (next: string) => void;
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
  sortBy,
  sortOptions,
  onSortChange,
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
      className="ds-inbox-panel flex flex-col overflow-hidden @[900px]/pending:h-[min(calc(100dvh-224px),700px)] @[900px]/pending:min-h-[420px]"
    >
      {/* Queue Header */}
      <div className="ds-eval-list-head flex shrink-0 flex-col gap-2 px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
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
            <span className="truncate text-xs font-bold text-primary">Hàng chờ duyệt</span>
            <TagBadge label={String(totalItems)} tone="neutral" />
          </div>

          {sortOptions && sortOptions.length > 0 && onSortChange ? (
            <div className="w-[136px] shrink-0">
              <AppSelect
                label="Sắp xếp hàng chờ"
                isLabelHidden
                size="sm"
                options={sortOptions}
                value={sortBy ?? sortOptions[0].value}
                onChange={onSortChange}
                hasClear={false}
                hasSearch={false}
              />
            </div>
          ) : null}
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

        {/* Inline Bulk Action Strip when >=1 item is checked */}
        {selectedCount > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-2.5 py-1.5 ds-fade-in">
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
          const submittedText = formatDate(row.submittedDate);
          const periodDateSummary = [
            row.periodLabel?.trim(),
            submittedText !== "—" ? submittedText : null,
          ]
            .filter(Boolean)
            .join(" · ");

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
              className="ds-inbox-item flex cursor-pointer items-start gap-2 px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
            >
              {/* Checkbox (click/Enter/Space stops propagation so ticking doesn't hijack view) */}
              <div
                className="mt-0.5 shrink-0"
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
                className="ds-avatar-grad mt-0.5 h-8 w-8 shrink-0 text-[11px]"
                data-tone={tone}
                aria-hidden="true"
              >
                {getInitials(displayName)}
              </span>

              {/* Compact 3-Line Queue Summary */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className="truncate text-[13.5px] font-bold leading-snug text-primary"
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

                <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-secondary">
                  {row.companyCode ? (
                    <div className="shrink-0">
                      <CompanyChip companyCode={row.companyCode} size="sm" />
                    </div>
                  ) : null}
                  {row.departmentName ? (
                    <span
                      className="inline-flex min-w-0 flex-1 items-center gap-1"
                      title={row.departmentName}
                    >
                      <Building2 className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
                      <span className="truncate">{row.departmentName}</span>
                    </span>
                  ) : null}
                </div>

                <div className="mt-1 flex min-w-0 items-center justify-between gap-1.5">
                  <span
                    className="inline-flex min-w-0 flex-1 items-center gap-1 text-[11px] tabular-nums text-secondary"
                    title={periodDateSummary || undefined}
                  >
                    <Calendar className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
                    <span className="truncate">{periodDateSummary || "—"}</span>
                  </span>

                  <div className="min-w-0 max-w-[60%] shrink-0">
                    <EvaluationStatusBadge
                      status={row.status}
                      isRejected={row.isRejected}
                      displayLabel={row.isRejected ? "Bị trả lại" : undefined}
                      compact
                    />
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
