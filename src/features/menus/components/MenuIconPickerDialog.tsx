"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, Sparkles } from "lucide-react";
import {
  AppButton,
  AppEmptyState,
  AppSearchInput,
  DetailDialog,
  StatusFilterTabs,
} from "@/components/ds";
import {
  AVAILABLE_MENU_ICON_NAMES,
  LUCIDE_MENU_ICON_NAMES,
  RADIX_MENU_ICON_NAMES,
  getMenuIconSource,
  resolveMenuIcon,
  type MenuIconSource,
} from "@/design-system/registries";

type SourceFilter = "all" | MenuIconSource;

const INITIAL_VISIBLE_COUNT = 120;
const VISIBLE_STEP = 120;

export function MenuIconPickerDialog({
  isOpen,
  onOpenChange,
  value,
  onSelect,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  value: string;
  onSelect: (iconName: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery("");
    setSourceFilter("all");
    setVisibleCount(INITIAL_VISIBLE_COUNT);
    const id = window.requestAnimationFrame(() => searchRef.current?.focus());
    return () => window.cancelAnimationFrame(id);
  }, [isOpen]);

  const trimmedQuery = query.trim().toLowerCase();

  const matches = useMemo(() => {
    const filterByQuery = (list: string[]) =>
      trimmedQuery ? list.filter((name) => name.toLowerCase().includes(trimmedQuery)) : list;

    const lucide = filterByQuery(LUCIDE_MENU_ICON_NAMES);
    const radix = filterByQuery(RADIX_MENU_ICON_NAMES);
    return {
      lucide,
      radix,
      all: trimmedQuery ? [...lucide, ...radix] : AVAILABLE_MENU_ICON_NAMES,
    };
  }, [trimmedQuery]);

  const activeList =
    sourceFilter === "lucide"
      ? matches.lucide
      : sourceFilter === "radix"
        ? matches.radix
        : matches.all;

  const visibleItems = useMemo(
    () => activeList.slice(0, visibleCount),
    [activeList, visibleCount],
  );
  const remainingCount = Math.max(0, activeList.length - visibleItems.length);

  return (
    <DetailDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="Chọn biểu tượng menu"
      subtitle={`Bao gồm ${LUCIDE_MENU_ICON_NAMES.length.toLocaleString("vi-VN")} icon Lucide và ${RADIX_MENU_ICON_NAMES.length.toLocaleString("vi-VN")} icon Radix (tổng ${AVAILABLE_MENU_ICON_NAMES.length.toLocaleString("vi-VN")}).`}
      width={780}
      bodyScrollable={false}
      footer={
        <>
          {value ? (
            <AppButton
              label="Xóa biểu tượng"
              variant="secondary"
              size="sm"
              onClick={() => {
                onSelect("");
                onOpenChange(false);
              }}
            />
          ) : null}
          <AppButton
            label="Đóng"
            variant="secondary"
            size="sm"
            onClick={() => onOpenChange(false)}
          />
        </>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-[220px] flex-1">
            <AppSearchInput
              inputRef={searchRef}
              label="Tìm biểu tượng"
              value={query}
              onChange={(next) => {
                setQuery(next);
                setVisibleCount(INITIAL_VISIBLE_COUNT);
              }}
              placeholder="Tìm tên icon (VD: Building2, Users, Shield, HomeIcon...)"
              size="md"
            />
          </div>
          <StatusFilterTabs
            label="Bộ biểu tượng"
            value={sourceFilter}
            onChange={(next) => {
              setSourceFilter(next as SourceFilter);
              setVisibleCount(INITIAL_VISIBLE_COUNT);
            }}
            items={[
              { value: "all", label: "Tất cả", count: matches.all.length, tone: "blue" },
              { value: "lucide", label: "Lucide", count: matches.lucide.length, tone: "green" },
              { value: "radix", label: "Radix", count: matches.radix.length, tone: "neutral" },
            ]}
          />
        </div>

        <div className="min-h-[320px] flex-1 overflow-y-auto overscroll-contain pr-1">
          {visibleItems.length === 0 ? (
            <AppEmptyState
              icon={<Sparkles className="h-5 w-5" />}
              title="Không tìm thấy biểu tượng phù hợp"
              description="Thử từ khóa ngắn hơn (tiếng Anh), ví dụ: building, user, file, chart, calendar."
              isCompact
            />
          ) : (
            <div className="flex flex-col gap-3 pb-1">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5">
                {visibleItems.map((name) => {
                  const IconComp = resolveMenuIcon(name);
                  const src = getMenuIconSource(name);
                  const isSelected = value === name;
                  return (
                    <button
                      key={name}
                      type="button"
                      title={`${name} (${src === "lucide" ? "Lucide" : "Radix"})`}
                      onClick={() => {
                        onSelect(name);
                        onOpenChange(false);
                      }}
                      className={`group relative flex flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-center transition-colors ds-interactive ${
                        isSelected
                          ? "border-blue-ring bg-blue-subtle/80 text-blue-vivid"
                          : "border-border bg-card text-primary hover:border-blue-ring hover:bg-overlay-hover"
                      }`}
                    >
                      {isSelected ? (
                        <span
                          className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-blue-subtle text-blue-vivid"
                          aria-hidden="true"
                        >
                          <Check className="h-3 w-3" />
                        </span>
                      ) : null}
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted/70 text-primary group-hover:text-blue-vivid">
                        <IconComp className="h-4 w-4" />
                      </span>
                      <span className="w-full truncate text-[11.5px] font-medium leading-tight">
                        {name}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider text-secondary">
                        {src === "lucide" ? "Lucide" : "Radix"}
                      </span>
                    </button>
                  );
                })}
              </div>

              {remainingCount > 0 ? (
                <div className="flex items-center justify-center pt-1">
                  <AppButton
                    label={`Hiển thị thêm (còn ${remainingCount.toLocaleString("vi-VN")} icon)`}
                    variant="secondary"
                    size="sm"
                    onClick={() => setVisibleCount((prev) => prev + VISIBLE_STEP)}
                  />
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </DetailDialog>
  );
}
