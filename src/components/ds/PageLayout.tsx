"use client";

import React, { type ReactNode } from "react";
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

const ARTWORK_SRC: Record<PageHeaderArtwork, string> = {
  dashboard: "/images/headers/wave-dashboard.webp",
  evaluation: "/images/headers/wave-evaluation.webp",
  summary: "/images/headers/wave-summary.webp",
  organization: "/images/headers/art-organization.webp",
  admin: "/images/headers/art-admin.webp",
  personal: "/images/headers/wave-personal.webp",
};

export function PageHeader({
  eyebrow,
  title,
  description,
  badge,
  actions,
  artwork = "dashboard",
  icon,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  badge?: ReactNode;
  actions?: ReactNode;
  artwork?: PageHeaderArtwork;
  icon?: ReactNode;
}) {
  return (
    <header
      data-artwork={artwork}
      className="ds-page-header relative overflow-hidden rounded-xl border border-border bg-surface"
    >
      <div className="ds-page-header-accent" aria-hidden="true" />
      <div className="ds-page-header-ambient" aria-hidden="true" />
      <div className="ds-page-header-art" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ARTWORK_SRC[artwork]} alt="" decoding="async" />
      </div>

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 md:px-5 md:py-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {icon ? (
            <span className="ds-page-header-icon" aria-hidden="true">
              {icon}
            </span>
          ) : null}
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            {eyebrow ? <span className="ds-page-header-eyebrow">{eyebrow}</span> : null}
            <div className="flex flex-wrap items-center gap-2">
              <Heading level={2}>{title}</Heading>
              {badge}
            </div>
            {description ? (
              <div className="ds-page-header-desc max-w-2xl">
                <Text type="supporting">{description}</Text>
              </div>
            ) : null}
          </div>
        </div>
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
