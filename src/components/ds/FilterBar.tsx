"use client";

import React, { useState, type ReactNode } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Token } from "@astryxdesign/core/Token";
import { Filter, RotateCcw, Search } from "lucide-react";
import { AppButton } from "./Buttons";

export interface ActiveFilterChip {
  key: string;
  label: string;
  onRemove: () => void;
}

export function ActiveFilterChips({
  chips,
  onClearAll,
}: {
  chips: ActiveFilterChip[];
  onClearAll?: () => void;
}) {
  if (chips.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 pt-1 ds-fade-in">
      <span className="text-xs font-medium text-secondary">Đang lọc:</span>
      {chips.map((chip) => (
        <Token key={chip.key} label={chip.label} size="sm" color="blue" onRemove={chip.onRemove} />
      ))}
      {onClearAll && chips.length > 1 ? (
        <AppButton label="Xóa tất cả" variant="ghost" size="sm" onClick={onClearAll} />
      ) : null}
    </div>
  );
}

/**
 * Unified FilterBar with primary controls, smoothly collapsible "Lọc thêm" drawer,
 * active filter chips, and optional explicit Apply / Reset actions.
 */
export function FilterBar({
  primaryControls,
  advancedControls,
  advancedActiveCount = 0,
  chips = [],
  onApply,
  onReset,
  applyLabel = "Áp dụng",
  isDirty = false,
  isApplyDisabled = false,
  defaultAdvancedOpen = false,
  advancedOpen: controlledOpen,
  onAdvancedOpenChange,
  trailingActions,
}: {
  primaryControls: ReactNode;
  advancedControls?: ReactNode;
  advancedActiveCount?: number;
  chips?: ActiveFilterChip[];
  onApply?: () => void;
  onReset?: () => void;
  applyLabel?: string;
  isDirty?: boolean;
  isApplyDisabled?: boolean;
  defaultAdvancedOpen?: boolean;
  advancedOpen?: boolean;
  onAdvancedOpenChange?: (open: boolean) => void;
  trailingActions?: ReactNode;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultAdvancedOpen);
  const isAdvancedOpen = controlledOpen ?? uncontrolledOpen;
  const setAdvancedOpen = (next: boolean) => {
    setUncontrolledOpen(next);
    onAdvancedOpenChange?.(next);
  };
  const hasActions = Boolean(advancedControls || onReset || onApply || trailingActions);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (isApplyDisabled) return;
        onApply?.();
      }}
      className="ds-filter-bar flex flex-col gap-2.5 rounded-xl border border-border bg-surface p-3"
    >
      <div className="ds-filter-bar-row flex flex-wrap items-end gap-2.5">
        <div className="ds-filter-bar-controls flex w-full min-w-0 flex-col gap-2.5 sm:w-auto sm:flex-[1_1_300px] sm:flex-row sm:flex-wrap sm:items-end">
          {primaryControls}
        </div>

        {hasActions ? (
          <div className="ds-filter-bar-actions ml-auto flex w-full shrink-0 flex-wrap items-center justify-end gap-1.5 sm:w-auto">
            {advancedControls ? (
              <AppButton
                label="Lọc thêm"
                variant={isAdvancedOpen ? "primary" : "secondary"}
                size="sm"
                icon={<Filter className="h-3.5 w-3.5" />}
                endContent={
                  advancedActiveCount > 0 ? (
                    <Badge variant="info" label={advancedActiveCount} />
                  ) : undefined
                }
                onClick={() => setAdvancedOpen(!isAdvancedOpen)}
              />
            ) : null}
            {onReset ? (
              <AppButton
                label="Xóa lọc"
                variant="secondary"
                size="sm"
                icon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={onReset}
              />
            ) : null}
            {onApply ? (
              <AppButton
                type="submit"
                label={applyLabel}
                variant="primary"
                size="sm"
                icon={<Search className="h-3.5 w-3.5" />}
                isDisabled={isApplyDisabled}
              />
            ) : null}
            {trailingActions}
          </div>
        ) : null}
      </div>

      {advancedControls ? (
        <div className="ds-collapsible" data-open={isAdvancedOpen ? "true" : "false"}>
          <div className="ds-collapsible-inner">
            <div className="grid grid-cols-1 gap-2.5 border-t border-border pt-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {advancedControls}
            </div>
          </div>
        </div>
      ) : null}

      {isDirty && onApply ? (
        <p className="text-xs text-warning">
          Bộ lọc đã thay đổi — nhấn &ldquo;{applyLabel}&rdquo; để cập nhật danh sách.
        </p>
      ) : null}

      <ActiveFilterChips chips={chips} onClearAll={onReset} />
    </form>
  );
}
