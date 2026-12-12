"use client";

import { Building2, EyeOff, Users } from "lucide-react";
import { AppToggleButton } from "@/components/ds/Buttons";
import { StatusFilterTabs } from "@/components/ds/NavigationTabs";
import type { DashboardLeaderboardTab } from "../types";

export function DashboardLeaderboardTabs({
  value,
  onChange,
}: {
  value: DashboardLeaderboardTab;
  onChange: (value: DashboardLeaderboardTab) => void;
}) {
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
}: {
  checked: boolean;
  count: number;
  onToggle: () => void;
}) {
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
        <span className="inline-flex h-[18px] min-w-[19px] items-center justify-center rounded-full bg-muted px-[5px] text-[11px] font-bold tabular-nums text-secondary">
          {count}
        </span>
      </span>
    </AppToggleButton>
  );
}
