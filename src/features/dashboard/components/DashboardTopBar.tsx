"use client";

import React, { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarRange, RefreshCw, RotateCcw } from "lucide-react";
import { AppButton, AppIconButton } from "@/components/ds/Buttons";
import { InlineErrorBanner } from "@/components/ds/Feedback";
import { AppSelect } from "@/components/ds/FormControls";
import type { useDashboardData } from "../hooks/useDashboardData";
import { DashboardModeSwitch } from "./DashboardModeSwitch";

interface DashboardTopBarProps {
  data: ReturnType<typeof useDashboardData>;
  mode?: "classic" | "spatial";
  children?: ReactNode;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Chào buổi sáng";
  if (hour >= 12 && hour < 18) return "Chào buổi chiều";
  return "Chào buổi tối";
}

const COUNTDOWN_TONE_CLASSES: Record<string, string> = {
  green: "border-[var(--ribbon-green-border)] bg-[var(--ribbon-green-bg)] text-[var(--ribbon-green-ink)]",
  orange: "border-[var(--ribbon-orange-border)] bg-[var(--ribbon-orange-bg)] text-[var(--ribbon-orange-ink)]",
  red: "border-[var(--ribbon-red-border)] bg-[var(--ribbon-red-bg)] text-[var(--ribbon-red-ink)]",
  blue: "border-[var(--ribbon-blue-border)] bg-[var(--ribbon-blue-bg)] text-[var(--ribbon-blue-ink)]",
  neutral: "border-[var(--ribbon-neutral-border)] bg-[var(--ribbon-neutral-bg)] text-[var(--ribbon-neutral-ink)]",
};

export function DashboardTopBar({
  data,
  mode = "classic",
  children,
}: DashboardTopBarProps) {
  const [greeting, setGreeting] = useState("Xin chào");
  useEffect(() => setGreeting(getTimeGreeting()), []);

  const {
    user, selectedPeriod, selectedType, countdown, openPeriodsCount, openPeriodsBusy,
    statsRestricted, statsError, typeOptions, periodOptions, selectedTypeId, selectedPeriodId,
    lookupBusy, periodsBusy, anyBusy, isDefaultFilters, onTypeChange, onPeriodChange,
    onResetFilters, onRefresh,
  } = data;
  const spatial = mode === "spatial";
  const displayName = user?.fullName?.trim() || user?.username?.trim() || "Thành viên DCG";
  const activeContext = selectedPeriod?.name || selectedType?.name || "Hệ thống đánh giá hiệu suất KPI";
  const typeSelectClassName = spatial
    ? "min-w-[128px] flex-[1_1_130px] min-[761px]:w-[152px] min-[761px]:flex-none"
    : "min-w-[156px] flex-[1_1_140px] min-[641px]:w-[192px] min-[641px]:flex-none";
  const periodSelectClassName = spatial
    ? "min-w-[128px] flex-[1_1_130px] min-[761px]:w-[176px] min-[761px]:flex-none"
    : "min-w-[156px] flex-[1_1_140px] min-[641px]:w-[240px] min-[641px]:flex-none";
  const modeSwitch = <DashboardModeSwitch current={mode} variant={spatial ? "glass" : "standard"} />;
  const openPeriodsLink = !openPeriodsBusy && openPeriodsCount > 0 ? (
    <Link
      href="/kpievaluation"
      className={
        spatial
          ? "group inline-flex h-[36px] shrink-0 items-center justify-center gap-[5px] whitespace-nowrap rounded-full border border-[var(--ribbon-green-border)] bg-[var(--ribbon-green-bg)] px-3 text-xs font-bold leading-none text-[var(--ribbon-green-ink)] no-underline"
          : "group inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--ribbon-green-border)] bg-[var(--ribbon-green-bg)] py-[3px] pr-2.5 pl-2 text-[11.5px] font-bold leading-[1.2] text-[var(--ribbon-green-ink)] no-underline transition-[transform,border-color,box-shadow] duration-150 hover:-translate-y-px hover:border-[var(--ribbon-green-dot)] hover:shadow-[0_4px_12px_-6px_color-mix(in_srgb,var(--ribbon-green-dot)_55%,transparent)]"
      }
    >
      <span
        className="h-[7px] w-[7px] shrink-0 rounded-full bg-[var(--ribbon-green-dot)] shadow-[0_0_0_2px_color-mix(in_srgb,var(--ribbon-green-dot)_24%,transparent)]"
        aria-hidden="true"
      />
      <span>{openPeriodsCount} kỳ đang mở</span>
      <ArrowUpRight
        className="h-3 w-3 transition-transform duration-150 group-hover:translate-x-[1.5px] group-hover:-translate-y-[1.5px]"
        aria-hidden="true"
      />
    </Link>
  ) : null;

  return (
    <>
      <header
        className={
          spatial
            ? "relative z-[5] flex min-h-[36px] flex-wrap items-center justify-between gap-x-4 gap-y-3 min-[1221px]:grid min-[1221px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
            : "flex flex-col items-stretch justify-between gap-x-5 gap-y-3 border-b border-[color-mix(in_srgb,var(--color-border)_62%,transparent)] pt-[0.1rem] pb-[0.7rem] min-[1025px]:flex-row min-[1025px]:flex-wrap min-[1025px]:items-end"
        }
      >
        <div
          className={
            spatial
              ? "grid h-auto w-full min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-[0.55rem] gap-y-[0.35rem] min-[761px]:flex min-[761px]:h-[36px] min-[761px]:w-auto min-[761px]:gap-[0.65rem] [&>.ds-dash-view-switch]:col-span-full [&>.ds-dash-view-switch]:justify-self-start"
              : "flex min-w-0 flex-1 basis-[300px] flex-col gap-[0.3rem]"
          }
        >
          {spatial ? modeSwitch : null}
          {spatial ? (
            <span
              className="h-2 w-2 shrink-0 rounded-full bg-[var(--d2-ember)] shadow-[0_0_0_2.5px_color-mix(in_srgb,var(--d2-ember)_24%,transparent)]"
              aria-hidden="true"
            />
          ) : null}
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h1
              className={
                spatial
                  ? "m-0 overflow-hidden text-ellipsis whitespace-normal text-[1.25rem] font-extrabold leading-none tracking-[-0.025em] text-primary min-[761px]:whitespace-nowrap [&>span]:text-[var(--d2-ember-ink)]"
                  : "m-0 text-[1.3rem] font-extrabold leading-[1.2] tracking-[-0.025em] text-primary [&>span]:text-accent"
              }
            >
              {greeting}, <span>{displayName}</span>
            </h1>
            {spatial ? null : openPeriodsLink}
          </div>
          {spatial ? null : (
            <div className="flex min-w-0 items-center gap-[0.45rem] text-xs leading-[1.35] text-secondary">
              <CalendarRange className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
              <span className="min-w-0 truncate font-medium" title={activeContext}>
                {activeContext}
              </span>
              {countdown ? (
                <span
                  className={`inline-flex shrink-0 items-center rounded-md border px-[7px] py-[1.5px] text-[11px] font-bold tabular-nums ${
                    COUNTDOWN_TONE_CLASSES[countdown.tone] ?? COUNTDOWN_TONE_CLASSES.neutral
                  }`}
                >
                  {countdown.label}
                </span>
              ) : null}
            </div>
          )}
        </div>
        {children}

        <div
          className={
            spatial
              ? "flex min-h-[36px] min-w-0 flex-wrap items-center justify-end gap-[0.45rem] min-[1221px]:flex-nowrap"
              : "flex w-full flex-wrap items-center justify-start gap-2 min-[641px]:w-auto min-[1025px]:justify-end"
          }
        >
          {spatial ? openPeriodsLink : modeSwitch}
          {!statsRestricted ? (
            <>
              <div className={typeSelectClassName}>
                <AppSelect
                  label="Loại đánh giá"
                  isLabelHidden
                  size="sm"
                  placeholder="Loại đánh giá"
                  options={typeOptions}
                  value={selectedTypeId}
                  onChange={onTypeChange}
                  hasClear={false}
                  hasSearch
                  isDisabled={lookupBusy || typeOptions.length === 0}
                />
              </div>

              <div className={periodSelectClassName}>
                <AppSelect
                  label="Kỳ đánh giá"
                  isLabelHidden
                  size="sm"
                  placeholder={periodsBusy ? "Đang tải kỳ…" : "Chọn kỳ"}
                  options={periodOptions}
                  value={selectedPeriodId}
                  onChange={onPeriodChange}
                  hasClear={false}
                  hasSearch
                  isDisabled={lookupBusy || periodsBusy || periodOptions.length === 0}
                />
              </div>

              {!isDefaultFilters ? (
                <AppButton
                  label="Đặt lại"
                  variant="secondary"
                  size="sm"
                  icon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={onResetFilters}
                  tooltip="Đặt lại bộ lọc về kỳ mặc định"
                />
              ) : null}
            </>
          ) : null}

          <AppIconButton
            label="Làm mới dữ liệu"
            variant="secondary"
            size="sm"
            icon={<RefreshCw className={`h-4 w-4 ${anyBusy ? "animate-spin" : ""}`} />}
            isDisabled={anyBusy}
            onClick={onRefresh}
          />
        </div>
      </header>
      {statsError && !statsRestricted ? (
        <div className={spatial ? "relative z-10" : undefined}>
          <InlineErrorBanner title="Chưa tải đủ dữ liệu tổng quan" message={statsError} onRetry={onRefresh} />
        </div>
      ) : null}
    </>
  );
}
