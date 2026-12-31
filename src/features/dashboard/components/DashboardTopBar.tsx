"use client";

import React, { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CalendarRange, RefreshCw, RotateCcw } from "lucide-react";
import { AppButton, AppIconButton, AppSelect, InlineErrorBanner } from "@/components/ds";
import { resolveCompanyLogo } from "@/design-system/registries";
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
    ? "min-w-[150px] flex-1 lg:w-[205px] lg:flex-none xl:w-[228px]"
    : "w-full min-w-0 sm:w-52";
  const periodSelectClassName = spatial
    ? "min-w-[160px] flex-1 lg:w-[225px] lg:flex-none xl:w-[250px]"
    : "min-w-0 flex-1 sm:w-44 sm:flex-none";
  const modeSwitch = <DashboardModeSwitch current={mode} variant={spatial ? "glass" : "standard"} />;
  const openPeriodsLink = !openPeriodsBusy && openPeriodsCount > 0 ? (
    <Link
      href="/kpievaluation"
      className={
        spatial
          ? "group inline-flex h-[30px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--ribbon-green-border)] bg-[var(--ribbon-green-bg)] px-2.5 text-xs font-bold leading-none text-[var(--ribbon-green-ink)] no-underline transition-[transform,border-color,box-shadow] duration-150 hover:-translate-y-px hover:border-[var(--ribbon-green-dot)] hover:shadow-[0_4px_12px_-6px_color-mix(in_srgb,var(--ribbon-green-dot)_55%,transparent)]"
          : "group inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--ribbon-green-border)] bg-[var(--ribbon-green-bg)] py-[3px] pr-2.5 pl-2 text-xs font-bold leading-[1.2] text-[var(--ribbon-green-ink)] no-underline transition-[transform,border-color,box-shadow] duration-150 hover:-translate-y-px hover:border-[var(--ribbon-green-dot)] hover:shadow-[0_4px_12px_-6px_color-mix(in_srgb,var(--ribbon-green-dot)_55%,transparent)]"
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

  if (spatial) {
    return (
      <>
        <header className="relative z-[5] flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
          {/* Left: Full readable greeting + compact mode switch & open periods pill */}
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="h-2 w-2 shrink-0 rounded-full bg-[var(--d2-ember)] shadow-[0_0_0_2.5px_color-mix(in_srgb,var(--d2-ember)_24%,transparent)]"
                aria-hidden="true"
              />
              <h1 className="m-0 min-w-0 truncate text-lg font-extrabold leading-snug tracking-[-0.02em] text-primary [&>span]:text-[var(--d2-ember-ink)]" title={`${greeting}, ${displayName}`}>
                {greeting}, <span>{displayName}</span>
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {modeSwitch}
              {openPeriodsLink}
              {children}
            </div>
          </div>

          {/* Right: Spacious period filters + compact utility icon buttons */}
          <div className="flex w-full min-w-0 flex-wrap items-center gap-2 lg:w-auto lg:shrink-0 lg:justify-end">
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
                    isDisabled={!selectedTypeId || lookupBusy || periodsBusy || periodOptions.length === 0}
                  />
                </div>

                {!isDefaultFilters ? (
                  <AppIconButton
                    label="Đặt lại bộ lọc về kỳ mặc định"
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
              icon={<RefreshCw className={`h-4 w-4 ${anyBusy ? "motion-safe:animate-spin" : ""}`} />}
              isDisabled={anyBusy}
              onClick={onRefresh}
            />
          </div>
        </header>
        {statsError && !statsRestricted ? (
          <div className="relative z-10">
            <InlineErrorBanner title="Chưa tải đủ dữ liệu tổng quan" message={statsError} onRetry={onRefresh} />
          </div>
        ) : null}
      </>
    );
  }

  return (
    <>
      <header className="ds-dash-welcome grid grid-cols-1 items-center gap-4 rounded-[22px] p-4 md:grid-cols-[minmax(0,1fr)_auto] md:gap-x-6 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 md:col-start-2 md:row-span-2 md:row-start-1 md:flex-col md:gap-3">
          <Image
            src={resolveCompanyLogo("DCG")}
            alt="Đèo Cả Group"
            width={391}
            height={400}
            className="ds-dash-logo h-auto w-11 rounded-xl p-1.5 md:w-[4.5rem] md:rounded-[20px] md:p-2.5"
          />
          {modeSwitch}
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h1 className="ds-dash-greeting m-0 text-[clamp(1.4rem,2.05vw,2.25rem)] leading-[1.26] font-medium tracking-[-0.04em] wrap-anywhere text-[var(--shell-sidebar-strong)]">
              {greeting},{" "}
              <span key={displayName} className="font-extrabold max-sm:block">
                {displayName.split(/\s+/).map((word, index) => (
                  <React.Fragment key={index}>
                    {index > 0 && " "}
                    <span className="inline-block max-w-full" style={{ animationDelay: `${Math.min(index, 6) * 48}ms` }}>{word}</span>
                  </React.Fragment>
                ))}
              </span>
            </h1>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-[0.8125rem] leading-[1.35] text-secondary">
            <span className="flex min-w-0 items-center gap-1.5 font-semibold wrap-anywhere" title={activeContext}>
              <CalendarRange className="size-4 shrink-0 text-accent" aria-hidden="true" />
              {activeContext}
            </span>
            {countdown ? (
              <span
                className={`inline-flex shrink-0 items-center rounded-md border px-[7px] py-[1.5px] text-xs font-bold tabular-nums ${
                  COUNTDOWN_TONE_CLASSES[countdown.tone] ?? COUNTDOWN_TONE_CLASSES.neutral
                }`}
              >
                {countdown.label}
              </span>
            ) : null}
            {openPeriodsLink}
          </div>
        </div>
        {children}

        <div className="flex w-full flex-wrap items-center gap-2">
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
                  isDisabled={!selectedTypeId || lookupBusy || periodsBusy || periodOptions.length === 0}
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
            icon={<RefreshCw className={`h-4 w-4 ${anyBusy ? "motion-safe:animate-spin" : ""}`} />}
            isDisabled={anyBusy}
            onClick={onRefresh}
          />
        </div>
      </header>
      {statsError && !statsRestricted ? (
        <InlineErrorBanner title="Chưa tải đủ dữ liệu tổng quan" message={statsError} onRetry={onRefresh} />
      ) : null}
    </>
  );
}
