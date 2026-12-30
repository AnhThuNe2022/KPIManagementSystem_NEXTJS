"use client";

import { useRef, type KeyboardEvent } from "react";
import { Building2, EyeOff, Users } from "lucide-react";
import { AppToggleButton } from "@/components/ds/Buttons";
import { StatusFilterTabs } from "@/components/ds/NavigationTabs";
import type { DashboardLeaderboardTab } from "../types";

const LEADERBOARD_TAB_ITEMS: Array<{
  value: DashboardLeaderboardTab;
  label: string;
}> = [
  { value: "individual", label: "Cá nhân" },
  { value: "company", label: "Đơn vị" },
];

export function DashboardLeaderboardTabs({
  value,
  onChange,
  variant = "default",
}: {
  value: DashboardLeaderboardTab;
  onChange: (value: DashboardLeaderboardTab) => void;
  variant?: "default" | "spatial";
}) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  if (variant === "spatial") {
    const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
      let nextIndex = -1;
      if (e.key === "ArrowRight") nextIndex = (index + 1) % LEADERBOARD_TAB_ITEMS.length;
      else if (e.key === "ArrowLeft")
        nextIndex = (index - 1 + LEADERBOARD_TAB_ITEMS.length) % LEADERBOARD_TAB_ITEMS.length;
      else if (e.key === "Home") nextIndex = 0;
      else if (e.key === "End") nextIndex = LEADERBOARD_TAB_ITEMS.length - 1;
      if (nextIndex === -1) return;
      e.preventDefault();
      const target = LEADERBOARD_TAB_ITEMS[nextIndex];
      if (!target) return;
      onChange(target.value);
      tabRefs.current[nextIndex]?.focus();
    };

    return (
      <div
        role="tablist"
        aria-label="Chế độ bảng xếp hạng"
        className="grid w-full grid-cols-2 gap-1 rounded-[10px] border border-[var(--d2-glass-border)] bg-[color-mix(in_srgb,var(--color-background-muted)_45%,transparent)] p-[3px]"
      >
        {LEADERBOARD_TAB_ITEMS.map((item, idx) => {
          const isSelected = value === item.value;
          return (
            <button
              key={item.value}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onChange(item.value)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className="ds-interactive inline-flex h-7 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] border border-transparent px-2 text-xs font-semibold text-secondary hover:bg-[color-mix(in_srgb,var(--d2-glass-bg)_70%,transparent)] hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent aria-selected:border-[color-mix(in_srgb,var(--d2-ember)_42%,var(--d2-glass-border))] aria-selected:bg-[var(--d2-glass-bg-hover)] aria-selected:font-bold aria-selected:text-primary aria-selected:shadow-[0_1px_4px_0_var(--shell-shadow-soft)]"
            >
              {item.value === "individual" ? (
                <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <StatusFilterTabs
      label="Chế độ bảng xếp hạng"
      value={value}
      onChange={(next) => onChange(next === "company" ? "company" : "individual")}
      items={[
        { value: "individual", label: "Cá nhân", icon: <Users className="h-3.5 w-3.5" /> },
        { value: "company", label: "Đơn vị", icon: <Building2 className="h-3.5 w-3.5" /> },
      ]}
    />
  );
}

export function DashboardZeroScoreToggle({
  checked,
  count,
  onToggle,
  variant = "default",
}: {
  checked: boolean;
  count: number;
  onToggle: () => void;
  variant?: "default" | "spatial";
}) {
  if (variant === "spatial") {
    return (
      <button
        type="button"
        aria-pressed={checked}
        onClick={() => onToggle()}
        data-active={checked ? "true" : "false"}
        title={checked ? "Hiện lại hồ sơ 0 điểm" : `Ẩn ${count} hồ sơ chưa có điểm`}
        className="ds-d2-glass ds-interactive inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-xs font-bold leading-none text-secondary hover:border-[color-mix(in_srgb,var(--d2-ember)_52%,var(--d2-glass-border))] hover:bg-[var(--d2-glass-bg-hover)] hover:text-primary active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-[active=true]:border-[color-mix(in_srgb,var(--d2-ember)_44%,var(--d2-glass-border))] data-[active=true]:text-primary"
      >
        <EyeOff
          className={`h-3.5 w-3.5 shrink-0 transition-colors duration-150 ${
            checked ? "text-[var(--d2-ember-ink)]" : "text-secondary"
          }`}
          aria-hidden="true"
        />
        <span>Ẩn 0đ</span>
        <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-background-muted)_85%,transparent)] px-[5px] text-xs font-extrabold tabular-nums text-primary">
          {count}
        </span>
      </button>
    );
  }

  return (
    <AppToggleButton
      label="Ẩn hồ sơ 0 điểm"
      size="sm"
      isPressed={checked}
      onPressedChange={() => onToggle()}
      icon={<EyeOff className="h-3.5 w-3.5" aria-hidden="true" />}
      tooltip={checked ? "Hiện lại hồ sơ 0 điểm" : `Ẩn ${count} hồ sơ chưa có điểm`}
    >
      <span className="inline-flex items-center gap-1.5">
        <span>Ẩn 0đ</span>
        <span className="inline-flex h-[18px] min-w-[19px] items-center justify-center rounded-full bg-muted px-[5px] text-xs font-bold tabular-nums text-secondary">
          {count}
        </span>
      </span>
    </AppToggleButton>
  );
}
