"use client";

import React, { type ReactNode } from "react";
import Link from "next/link";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Check, Clock, XCircle } from "lucide-react";
import { formatDateTime } from "@/lib/format/formatters";
import { EvaluationStatusBadge } from "./DomainBadges";

export function PageFrame({
  children,
  maxWidth = "full",
}: {
  children: ReactNode;
  maxWidth?: "full" | "wide" | "narrow";
}) {
  const widthClass =
    maxWidth === "narrow"
      ? "mx-auto w-full max-w-4xl"
      : maxWidth === "wide"
        ? "mx-auto w-full max-w-7xl"
        : "w-full";

  return <div className={`${widthClass} flex flex-col gap-3 p-3 md:p-4 ds-fade-in`}>{children}</div>;
}

export type PageHeaderArtwork =
  | "dashboard"
  | "evaluation"
  | "summary"
  | "organization"
  | "admin"
  | "personal";

export interface HeaderRouteSwitchItem {
  id: string;
  label: string;
  href: string;
  active: boolean;
  count?: number;
}

export interface HeaderRouteSwitchProps {
  items: HeaderRouteSwitchItem[];
  ariaLabel?: string;
}

export function HeaderRouteSwitch({
  items,
  ariaLabel = "Chuyển chế độ xem",
}: HeaderRouteSwitchProps) {
  if (items.length === 0) return null;

  return (
    <nav aria-label={ariaLabel} className="ds-ph-routeSwitch">
      {items.map((item) => (
        <Link
          key={item.id}
          href={item.href}
          className="ds-ph-routeSwitch-item"
          data-active={item.active ? "true" : "false"}
          aria-current={item.active ? "page" : undefined}
        >
          <span className="ds-ph-routeSwitch-label">{item.label}</span>
          {typeof item.count === "number" ? (
            <span className="ds-ph-routeSwitch-count">{item.count}</span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}

export interface HeaderProgressPillProps {
  label: string;
  percent: number;
  detail?: string;
}

export function HeaderProgressPill({ label, percent, detail }: HeaderProgressPillProps) {
  const clamped = Number.isFinite(percent) ? Math.min(100, Math.max(0, Math.round(percent))) : 0;

  return (
    <div className="ds-ph-progressPill" title={detail ? `${label}: ${clamped}% (${detail})` : `${label}: ${clamped}%`}>
      <div className="ds-ph-progressPill-head">
        <span className="ds-ph-progressPill-labelGroup">
          <span className="ds-ph-progressPill-label">{label}</span>
          {detail ? <span className="ds-ph-progressPill-detail">· {detail}</span> : null}
        </span>
        <span className="ds-ph-progressPill-pct">{clamped}%</span>
      </div>
      <div
        className="ds-ph-progressPill-track"
        role="progressbar"
        aria-label={label}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span className="ds-ph-progressPill-fill" style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
}

export type HeaderStatusTone = "blue" | "red" | "green" | "orange" | "neutral";

export interface HeaderStatusPillProps {
  label: string;
  tone?: HeaderStatusTone;
  pulsing?: boolean;
}

export function HeaderStatusPill({
  label,
  tone = "neutral",
  pulsing = false,
}: HeaderStatusPillProps) {
  return (
    <span
      className="ds-ph-statusPill"
      data-tone={tone}
      data-pulsing={pulsing ? "true" : "false"}
      title={label}
    >
      <span className="ds-ph-statusPill-dot" aria-hidden="true" />
      <span className="ds-ph-statusPill-label">{label}</span>
    </span>
  );
}

export interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  badge?: ReactNode;
  actions?: ReactNode;
  artwork?: PageHeaderArtwork;
  icon?: ReactNode;
  contextDomain?: string;
  contextMeta?: string;
  extra?: ReactNode;
}

const DEFAULT_DOMAIN_LABEL: Record<PageHeaderArtwork, string> = {
  dashboard: "TỔNG QUAN ĐIỀU HÀNH KPI",
  evaluation: "QUY TRÌNH ĐÁNH GIÁ KPI",
  summary: "TỔNG HỢP & BÁO CÁO KPI",
  organization: "CƠ CẤU TỔ CHỨC · ĐƠN VỊ THÀNH VIÊN",
  admin: "QUẢN TRỊ HỆ THỐNG KPI",
  personal: "HỒ SƠ & ĐÁNH GIÁ CÁ NHÂN",
};

export function PageHeader({
  eyebrow,
  title,
  description,
  badge,
  actions,
  artwork = "dashboard",
  icon,
  contextDomain,
  contextMeta,
  extra,
}: PageHeaderProps) {
  const resolvedDomain = contextDomain ?? eyebrow ?? DEFAULT_DOMAIN_LABEL[artwork];

  return (
    <header
      data-artwork={artwork}
      className="ds-page-header relative overflow-hidden rounded-xl border border-border bg-surface"
    >
      <div className="ds-ph-tel-body">
        <div className="ds-ph-tel-lead">
          {icon ? (
            <span className="ds-ph-tel-icon" aria-hidden="true">
              {icon}
            </span>
          ) : null}
          <div className="ds-ph-tel-identity">
            <div className="ds-ph-tel-metaRow">
              <span className="ds-ph-tel-eyebrow" title={resolvedDomain}>
                {resolvedDomain}
              </span>
              {contextMeta ? (
                <span className="ds-ph-tel-metaPill" title={contextMeta}>
                  {contextMeta}
                </span>
              ) : null}
            </div>
            <div className="ds-ph-titleRow">
              <Heading level={2}>{title}</Heading>
              {badge}
            </div>
            {description ? (
              <div className="ds-ph-tel-desc" title={description}>
                <Text type="supporting" as="p" display="block" wordBreak="break-word">
                  {description}
                </Text>
              </div>
            ) : null}
          </div>
        </div>

        {extra ? <div className="ds-ph-extraWrap">{extra}</div> : null}

        {actions ? <div className="ds-page-header-actions">{actions}</div> : null}
      </div>
    </header>
  );
}

export interface MetricCardItem {
  id: string;
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  tone?: "blue" | "green" | "orange" | "red" | "neutral";
}

export function MetricStrip({ items }: { items: MetricCardItem[] }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.id} className="ds-metric-card" data-tone={item.tone ?? "blue"}>
          <div className="flex items-center justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <div
                className="truncate text-xs font-semibold leading-tight text-secondary"
                title={item.label}
              >
                {item.label}
              </div>
              <div className="mt-1 flex min-w-0 items-baseline gap-2">
                <span className="shrink-0 text-xl font-extrabold leading-tight tracking-tight tabular-nums text-primary">
                  {item.value}
                </span>
                {item.hint ? (
                  <span
                    className="min-w-0 truncate text-xs leading-tight text-secondary"
                    title={item.hint}
                  >
                    {item.hint}
                  </span>
                ) : null}
              </div>
            </div>
            {item.icon ? (
              <div className="ds-metric-icon" aria-hidden="true">
                {item.icon}
              </div>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

export function MasterDetailFrame({
  main,
  detail,
  isDetailOpen = true,
  detailWidth = "lg:w-[360px] xl:w-[400px]",
}: {
  main: ReactNode;
  detail: ReactNode;
  isDetailOpen?: boolean;
  detailWidth?: string;
}) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
      <div className="min-w-0 flex-1">{main}</div>
      {isDetailOpen ? (
        <aside
          className={`w-full shrink-0 ${detailWidth} lg:sticky lg:top-[calc(var(--shell-header-height,60px)+20px)] ds-fade-in ds-panel-transition`}
        >
          {detail}
        </aside>
      ) : null}
    </div>
  );
}

export interface TimelineEntry {
  id: string | number;
  actorName: string;
  roleOrLevel?: string | null;
  status?: string | null;
  statusLabel?: string | null;
  comment?: string | null;
  timestamp?: string | null;
}

function resolveCompactTimelineTone(status?: string | null): "waiting" | "success" | "danger" | "info" {
  const s = (status ?? "").toLowerCase();
  if (s.includes("reject") || s.includes("denied") || s.includes("từ chối")) return "danger";
  if (s.includes("pending") || s.includes("reviewing") || s.includes("chờ")) return "waiting";
  if (s.includes("approved") || s.includes("completed") || s.includes("done") || s.includes("hoàn tất")) {
    return "success";
  }
  return "info";
}

export function ApprovalTimeline({
  entries,
  emptyLabel = "Chưa có lịch sử phê duyệt.",
  highlightFirst = false,
}: {
  entries: TimelineEntry[];
  emptyLabel?: string;
  highlightFirst?: boolean;
}) {
  if (entries.length === 0) {
    return <Text type="supporting">{emptyLabel}</Text>;
  }

  return (
    <ol className="ds-compact-timeline">
      {entries.map((entry, idx) => {
        const tone = resolveCompactTimelineTone(entry.status ?? entry.statusLabel);
        const isLatest = highlightFirst && idx === 0;
        return (
          <li key={entry.id} className="ds-compact-timeline-item">
            <span
              aria-hidden="true"
              className="ds-compact-timeline-node"
              data-tone={tone}
            >
              {tone === "danger" ? (
                <XCircle className="h-3.5 w-3.5" />
              ) : tone === "waiting" ? (
                <Clock className="h-3.5 w-3.5" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
            </span>

            <div className="ds-compact-timeline-card" data-latest={isLatest ? "true" : undefined}>
              <div className="flex flex-wrap items-start justify-between gap-1.5">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-primary">
                    {entry.actorName}
                  </div>
                  {entry.roleOrLevel ? (
                    <div className="text-xs font-medium text-secondary">{entry.roleOrLevel}</div>
                  ) : null}
                </div>
                {entry.status || entry.statusLabel ? (
                  <EvaluationStatusBadge
                    status={entry.status}
                    displayLabel={entry.statusLabel}
                    compact
                  />
                ) : null}
              </div>

              {entry.comment ? (
                <p className="ds-timeline-quote mt-2">{entry.comment}</p>
              ) : null}

              {entry.timestamp ? (
                <div className="mt-2 flex items-center gap-1 text-xs tabular-nums text-secondary">
                  <Clock className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
                  <span>{formatDateTime(entry.timestamp)}</span>
                </div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
