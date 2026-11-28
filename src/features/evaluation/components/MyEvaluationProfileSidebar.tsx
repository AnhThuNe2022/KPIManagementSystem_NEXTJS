"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Calendar,
  ChevronRight,
  Mail,
  Plus,
  UserCheck,
} from "lucide-react";
import {
  AppButton,
  CompanyChip,
  EvaluationStatusBadge,
  TagBadge,
} from "@/components/ds";
import { AssignmentType } from "@/design-system/registries";
import { useAuth } from "@/features/auth/AuthProvider";
import { getVisibleAssignments } from "@/features/user/assignmentState";
import { userApi } from "@/features/user/services/userApi";
import { userOrganizationApi } from "@/features/user/services/userOrganizationApi";
import type { EmployeeInforDto, UserOrganizationDto } from "@/features/user/types";
import {
  MyEvaluationMascotAvatar,
  type MascotMood,
} from "./MyEvaluationMascotAvatar";

export interface LatestEvaluationSummary {
  id: number;
  period?: string | null;
  status: string;
}

export interface MyEvaluationProfileSidebarProps {
  totalItems: number;
  loadedCount: number;
  waitingCount: number;
  doneCount: number;
  editableCount: number;
  pageSize: number;
  isStatsPartial: boolean;
  latestEvaluation?: LatestEvaluationSummary | null;
  mascotMood?: MascotMood;
  onMascotMoodChange?: (mood: MascotMood) => void;
  onSelectEditable?: () => void;
}

function ProfileStatsGrid({
  totalItems,
  waitingCount,
  doneCount,
  compact = false,
  className = "",
}: {
  totalItems: number;
  waitingCount: number;
  doneCount: number;
  compact?: boolean;
  className?: string;
}) {
  const tiles = [
    { label: "Tổng", value: totalItems, tone: undefined },
    { label: "Đang duyệt", value: waitingCount, tone: "orange" as const },
    { label: "Hoàn thành", value: doneCount, tone: "green" as const },
  ];

  return (
    <div className={`grid grid-cols-3 gap-2 ${className}`}>
      {tiles.map((tile) => (
        <div
          key={tile.label}
          className="ds-cv-stat"
          data-tone={tile.tone}
          data-compact={compact ? "true" : undefined}
        >
          <div className="ds-cv-stat-value">{tile.value}</div>
          <div className="text-[11px] font-medium text-secondary">{tile.label}</div>
        </div>
      ))}
    </div>
  );
}

function ProfileMetaChips({
  companyCode,
  companyName,
  departmentName,
  employeeCode,
  centered = false,
}: {
  companyCode: string | null;
  companyName: string | null;
  departmentName?: string | null;
  employeeCode: string | null;
  centered?: boolean;
}) {
  if (!companyCode && !departmentName && !employeeCode) return null;

  return (
    <div
      className={
        centered
          ? "mt-2 flex flex-wrap items-center justify-center gap-2"
          : "mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-secondary"
      }
    >
      {companyCode ? (
        <CompanyChip companyCode={companyCode} companyName={companyName} size="sm" />
      ) : null}
      {departmentName ? (
        <span className="truncate" title={departmentName}>
          {departmentName}
        </span>
      ) : null}
      {employeeCode ? <TagBadge label={employeeCode} tone="blue" /> : null}
    </div>
  );
}

function ProfileActions({
  editableCount = 0,
  compact = false,
  onMascotMoodChange,
  onSelectEditable,
}: {
  editableCount?: number;
  compact?: boolean;
  onMascotMoodChange?: (mood: MascotMood) => void;
  onSelectEditable?: () => void;
}) {
  return (
    <>
      {!compact && editableCount > 0 ? (
        <button
          type="button"
          onClick={onSelectEditable}
          onMouseEnter={() => onMascotMoodChange?.("determined")}
          onMouseLeave={() => onMascotMoodChange?.("idle")}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-orange-ring bg-orange-subtle px-3 py-1.5 text-xs font-semibold text-orange-vivid ds-interactive hover:opacity-90"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{editableCount} phiếu cần sửa / nháp</span>
        </button>
      ) : null}

      <div
        className={compact ? "w-full @[640px]/page:w-auto" : "w-full"}
        onMouseEnter={() => onMascotMoodChange?.("excited")}
        onMouseLeave={() => onMascotMoodChange?.("idle")}
      >
        <AppButton
          label="Tạo bản đánh giá"
          variant="primary"
          width="100%"
          icon={<Plus className="h-4 w-4" />}
          href="/kpievaluation"
        />
      </div>

      <Link
        href="/user-infor"
        onMouseEnter={() => onMascotMoodChange?.("curious")}
        onMouseLeave={() => onMascotMoodChange?.("idle")}
        className={`inline-flex items-center gap-1 text-xs text-secondary ds-interactive hover:text-accent ${
          compact ? "font-medium" : "font-semibold"
        }`}
      >
        <span>{compact ? "Hồ sơ chi tiết" : "Xem hồ sơ chi tiết"}</span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </>
  );
}

export function MyEvaluationProfileSidebar({
  totalItems,
  loadedCount,
  waitingCount,
  doneCount,
  editableCount,
  pageSize,
  isStatsPartial,
  latestEvaluation,
  mascotMood = "idle",
  onMascotMoodChange,
  onSelectEditable,
}: MyEvaluationProfileSidebarProps) {
  const { user, isLoading: authLoading } = useAuth();
  const [employee, setEmployee] = useState<EmployeeInforDto | null>(null);
  const [assignments, setAssignments] = useState<UserOrganizationDto[]>([]);
  const [profileLoading, setProfileLoading] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user?.id) {
      setEmployee(null);
      setAssignments([]);
      setProfileLoading(false);
      return;
    }

    const ctrl = new AbortController();
    setProfileLoading(true);

    Promise.allSettled([
      userApi.get(user.id, ctrl.signal),
      userOrganizationApi.getPaged(user.id, ctrl.signal),
    ])
      .then(([empResult, orgResult]) => {
        if (ctrl.signal.aborted) return;
        setEmployee(empResult.status === "fulfilled" ? empResult.value : null);
        setAssignments(orgResult.status === "fulfilled" ? orgResult.value.items : []);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setProfileLoading(false);
      });

    return () => ctrl.abort();
  }, [authLoading, user?.id]);

  const visibleAssignments = useMemo(() => getVisibleAssignments(assignments), [assignments]);

  const primaryAssignment = useMemo(
    () =>
      visibleAssignments.find((item) => item.assignmentType === AssignmentType.Primary) ??
      visibleAssignments[0] ??
      null,
    [visibleAssignments],
  );

  const concurrentCount = useMemo(
    () => (primaryAssignment ? Math.max(0, visibleAssignments.length - 1) : 0),
    [primaryAssignment, visibleAssignments.length],
  );

  const displayName =
    employee?.fullName?.trim() || user?.fullName?.trim() || "Hồ sơ cá nhân";

  const jobTitle =
    primaryAssignment?.jobTitle?.trim() || employee?.jobTitle?.trim() || null;

  const companyCode = primaryAssignment?.companyCode?.trim() || null;
  const companyName =
    primaryAssignment?.companyName?.trim() || employee?.companyName?.trim() || null;
  const departmentName =
    primaryAssignment?.departmentName?.trim() || employee?.department?.name?.trim() || null;
  const employeeCode =
    primaryAssignment?.employeeCode?.trim() || employee?.employeeCode?.trim() || null;
  const managerName = primaryAssignment?.managerName?.trim() || null;
  const email = employee?.email?.trim() || user?.email?.trim() || null;

  const completionPercent =
    loadedCount > 0 ? Math.round((doneCount / loadedCount) * 100) : 0;

  const showProfileSkeleton = (authLoading || profileLoading) && !employee;
  const hasWorkFacts = Boolean(departmentName || managerName || email || latestEvaluation);

  return (
    <aside
      aria-label="Hồ sơ cá nhân"
      className="ds-cv-card flex flex-col overflow-hidden @[1000px]/page:sticky @[1000px]/page:top-[calc(var(--shell-header-height,76px)+24px)] @[1000px]/page:max-h-[min(calc(100dvh-var(--shell-header-height,76px)-44px),740px)]"
    >
      {/* Narrow (<1000px): Compact horizontal Deoca CV banner above the list */}
      <div className="@[1000px]/page:hidden">
        <div className="ds-brand-stripe h-[3px] w-full" aria-hidden="true" />
        <div className="flex flex-col gap-4 p-4 sm:p-5 @[640px]/page:flex-row @[640px]/page:flex-wrap @[640px]/page:items-center @[640px]/page:justify-between">
          <div className="flex min-w-0 items-center gap-4 @[640px]/page:flex-1">
            {showProfileSkeleton ? (
              <>
                <Skeleton width={64} height={64} radius="rounded" index={0} />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <Skeleton width={156} height={20} index={1} />
                  <Skeleton width={116} height={16} index={2} />
                  <Skeleton width={180} height={14} index={3} />
                </div>
              </>
            ) : (
              <>
                <div className="shrink-0">
                  <MyEvaluationMascotAvatar mood={mascotMood} size={64} />
                </div>
                <div className="min-w-0 flex-1">
                  <h3
                    className="truncate text-base font-extrabold leading-snug text-primary"
                    title={displayName}
                  >
                    {displayName}
                  </h3>
                  {jobTitle ? (
                    <p
                      className="mt-0.5 truncate text-sm font-medium text-secondary"
                      title={jobTitle}
                    >
                      {jobTitle}
                    </p>
                  ) : null}
                  <ProfileMetaChips
                    companyCode={companyCode}
                    companyName={companyName}
                    departmentName={departmentName}
                    employeeCode={employeeCode}
                  />
                </div>
              </>
            )}
          </div>

          <ProfileStatsGrid
            totalItems={totalItems}
            waitingCount={waitingCount}
            doneCount={doneCount}
            compact
            className="@[640px]/page:min-w-[240px]"
          />

          <div className="flex w-full flex-col items-center gap-2 @[640px]/page:w-auto">
            <ProfileActions
              compact
              onMascotMoodChange={onMascotMoodChange}
            />
          </div>
        </div>
      </div>

      {/* Wide (>=1000px): Viewport-safe sticky Deoca Executive CV Rail */}
      <div className="hidden min-h-0 flex-1 flex-col @[1000px]/page:flex">
        {/* Scrollable upper CV content (scrolls gracefully ONLY on short laptops like 1366x768) */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {/* Deoca navy-royal cover header */}
          <div className="ds-cv-cover flex h-[76px] w-full shrink-0 items-start justify-between px-4 pt-3">
            <span className="ds-cv-cover-pill">Hồ sơ KPI</span>
          </div>

          {/* Body */}
          <div className="flex flex-col gap-3.5 px-5 pb-4 pt-0">
            {/* Overlapping Portrait + Identity */}
            <div className="flex flex-col items-center text-center">
              {showProfileSkeleton ? (
                <>
                  <div className="-mt-12 rounded-full ring-4 ring-surface">
                    <Skeleton width={96} height={96} radius="rounded" index={0} />
                  </div>
                  <div className="mt-3 flex w-full flex-col items-center gap-1.5">
                    <Skeleton width={164} height={22} index={1} />
                    <Skeleton width={128} height={16} index={2} />
                    <Skeleton width={110} height={22} index={3} />
                  </div>
                </>
              ) : (
                <>
                  <MyEvaluationMascotAvatar
                    mood={mascotMood}
                    size={96}
                    className="-mt-12 ring-4 ring-surface"
                  />

                  <h3
                    className="mt-2.5 max-w-full truncate text-lg font-extrabold tracking-tight text-primary"
                    title={displayName}
                  >
                    {displayName}
                  </h3>

                  {jobTitle ? (
                    <p
                      className="mt-0.5 max-w-full truncate text-sm font-medium text-secondary"
                      title={jobTitle}
                    >
                      {jobTitle}
                    </p>
                  ) : null}

                  <ProfileMetaChips
                    companyCode={companyCode}
                    companyName={companyName}
                    employeeCode={employeeCode}
                    centered
                  />
                </>
              )}
            </div>

            {/* Soft Tinted KPI Mini-Stat Tiles + Progress */}
            <div className="flex flex-col gap-2.5">
              <ProfileStatsGrid
                totalItems={totalItems}
                waitingCount={waitingCount}
                doneCount={doneCount}
              />

              <div className="flex flex-col gap-1">
                <ProgressBar
                  label="Tiến độ hoàn thành"
                  value={completionPercent}
                  max={100}
                  hasValueLabel
                  variant={completionPercent >= 100 && loadedCount > 0 ? "success" : "accent"}
                />
                {isStatsPartial ? (
                  <p
                    className="text-right text-[11px] text-secondary"
                    title={`Tiến độ và số trạng thái được tính trên ${pageSize} phiếu của trang hiện tại`}
                  >
                    Tính trên trang hiện tại
                  </p>
                ) : null}
              </div>
            </div>

            {/* Deoca-accented Work Facts */}
            {showProfileSkeleton ? (
              <div className="flex flex-col gap-2.5 border-t border-border pt-3.5">
                <Skeleton width={112} height={12} index={0} />
                <Skeleton width="100%" height={34} index={1} />
                <Skeleton width="88%" height={34} index={2} />
              </div>
            ) : hasWorkFacts ? (
              <div className="flex flex-col gap-2.5 border-t border-border pt-3.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                  Thông tin công tác
                </div>

                <dl className="flex flex-col gap-2">
                  {departmentName ? (
                    <div className="flex items-start gap-2.5">
                      <span className="ds-cv-fact-icon" aria-hidden="true">
                        <Building2 className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <dt className="text-[11px] font-medium text-secondary">Đơn vị</dt>
                        <dd
                          className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-primary"
                          title={
                            concurrentCount > 0
                              ? `${departmentName} (+${concurrentCount} kiêm nhiệm)`
                              : departmentName
                          }
                        >
                          <span>{departmentName}</span>
                          {concurrentCount > 0 ? (
                            <span className="ml-1.5 text-xs font-normal text-secondary">
                              (+{concurrentCount} kiêm nhiệm)
                            </span>
                          ) : null}
                        </dd>
                      </div>
                    </div>
                  ) : null}

                  {managerName ? (
                    <div className="flex items-start gap-2.5">
                      <span className="ds-cv-fact-icon" data-tone="cyan" aria-hidden="true">
                        <UserCheck className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <dt className="text-[11px] font-medium text-secondary">
                          Quản lý trực tiếp
                        </dt>
                        <dd
                          className="truncate text-[13.5px] font-semibold text-primary"
                          title={managerName}
                        >
                          {managerName}
                        </dd>
                      </div>
                    </div>
                  ) : null}

                  {email ? (
                    <div className="flex items-start gap-2.5">
                      <span className="ds-cv-fact-icon" data-tone="orange" aria-hidden="true">
                        <Mail className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <dt className="text-[11px] font-medium text-secondary">Email</dt>
                        <dd
                          className="truncate text-[13.5px] font-semibold text-primary"
                          title={email}
                        >
                          {email}
                        </dd>
                      </div>
                    </div>
                  ) : null}
                </dl>

                {latestEvaluation ? (
                  <div
                    onMouseEnter={() => onMascotMoodChange?.("surprised")}
                    onMouseLeave={() => onMascotMoodChange?.("idle")}
                  >
                    <ClickableCard
                      label={`Xem kỳ đánh giá gần nhất: ${latestEvaluation.period?.trim() || `Phiếu #${latestEvaluation.id}`}`}
                      href={`/evaluationDetail/${latestEvaluation.id}`}
                      padding={2}
                      className="ds-cv-latest-card mt-0.5"
                    >
                      <div className="flex flex-col gap-1.5 px-1 py-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-secondary">
                            <Calendar className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                            <span>Kỳ gần nhất</span>
                          </span>
                          <span className="inline-flex items-center gap-0.5 truncate text-xs font-bold text-primary">
                            <span>
                              {latestEvaluation.period?.trim() || `Phiếu #${latestEvaluation.id}`}
                            </span>
                            <ChevronRight
                              className="h-3.5 w-3.5 shrink-0 text-secondary"
                              aria-hidden="true"
                            />
                          </span>
                        </div>
                        <div>
                          <EvaluationStatusBadge status={latestEvaluation.status} compact />
                        </div>
                      </div>
                    </ClickableCard>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {/* Always-visible pinned action footer (never clipped on short viewports) */}
        <div className="flex shrink-0 flex-col items-center gap-2 border-t border-border bg-surface px-5 py-3.5">
          <ProfileActions
            editableCount={editableCount}
            onMascotMoodChange={onMascotMoodChange}
            onSelectEditable={onSelectEditable}
          />
        </div>
      </div>
    </aside>
  );
}
