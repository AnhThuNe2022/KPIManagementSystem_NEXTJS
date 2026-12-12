"use client";

import React from "react";
import Link from "next/link";
import { Compass, LayoutGrid } from "lucide-react";

interface DashboardModeSwitchProps {
  current: "classic" | "spatial";
  variant?: "standard" | "glass";
}

export function DashboardModeSwitch({
  current,
  variant = "standard",
}: DashboardModeSwitchProps) {
  return (
    <nav
      className="ds-dash-view-switch"
      data-variant={variant}
      aria-label="Chuyển đổi giao diện Dashboard"
    >
      <Link
        href="/dashboard"
        className="ds-dash-view-switch-btn"
        data-active={current === "spatial" ? "true" : "false"}
        aria-current={current === "spatial" ? "page" : undefined}
        title="Dashboard chính — Bản không gian 3D (/dashboard)"
      >
        <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Bản 1</span>
      </Link>
      <Link
        href="/dashboard2"
        className="ds-dash-view-switch-btn"
        data-active={current === "classic" ? "true" : "false"}
        aria-current={current === "classic" ? "page" : undefined}
        title="Dashboard tiêu chuẩn (/dashboard2)"
      >
        <LayoutGrid className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Bản 2</span>
      </Link>
    </nav>
  );
}
