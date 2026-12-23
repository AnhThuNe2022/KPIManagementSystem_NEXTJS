"use client";

import React from "react";
import { User } from "lucide-react";
import type { KPIEvaluationDto } from "../../types";

function InfoItem({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-secondary">
        {label}
      </dt>
      <dd className="mt-1 break-words text-sm font-medium text-primary">
        {value?.trim() || "Chưa cập nhật"}
      </dd>
    </div>
  );
}

export function KpiEmployeeHeader({ evaluation }: { evaluation: KPIEvaluationDto }) {
  const employeeName = evaluation.userFullName?.trim() || evaluation.userId?.trim() || "";
  const initials =
    employeeName
      .split(/\s+/)
      .filter(Boolean)
      .slice(-2)
      .map((part) => part[0])
      .join("")
      .toLocaleUpperCase("vi") || "NV";
  const managerCode =
    evaluation.systemcodeDirectManager?.trim() ||
    evaluation.systemcodeManagerDirect?.trim() ||
    null;

  return (
    <section aria-label="Thông tin nhân viên" className="ds-eval-card overflow-hidden">
      <div
        className="h-1 w-full bg-[linear-gradient(90deg,var(--color-accent)_0%,color-mix(in_srgb,var(--color-accent)_55%,transparent)_55%,transparent_100%)]"
        aria-hidden="true"
      />
      <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center">
        <div className="flex min-w-0 items-center gap-4">
          <div
            aria-hidden="true"
            className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[color-mix(in_srgb,var(--color-accent)_12%,transparent)] text-accent shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-accent)_20%,transparent)]"
          >
            {initials === "NV" ? (
              <User className="h-6 w-6" />
            ) : (
              <span className="text-lg font-bold">{initials}</span>
            )}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
              Nhân viên được đánh giá
            </p>
            <h2 className="mt-1 truncate text-xl font-bold tracking-tight text-primary">
              {employeeName || "Chưa có tên nhân viên"}
            </h2>
            <p className="mt-1 truncate text-sm text-secondary">
              {evaluation.jobPositionName?.trim() || "Chưa cập nhật chức danh"}
            </p>
          </div>
        </div>

        <dl className="grid gap-x-5 gap-y-4 border-t border-border pt-4 sm:grid-cols-2 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          <InfoItem label="Mã nhân viên" value={evaluation.systemcodeEmployee} />
          <InfoItem label="Quản lý trực tiếp" value={evaluation.managerDirect} />
          <InfoItem label="Mã quản lý" value={managerCode} />
          <InfoItem label="Chức danh quản lý" value={evaluation.jobDirectManager} />
        </dl>
      </div>
    </section>
  );
}
