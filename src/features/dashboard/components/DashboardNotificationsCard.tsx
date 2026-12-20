"use client";

import React from "react";
import Link from "next/link";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { ArrowRight, Bell, CheckCircle2 } from "lucide-react";
import { TagBadge } from "@/components/ds/DomainBadges";
import type { NotificationItem } from "@/features/notifications/types";
import { formatDate } from "@/lib/format/formatters";
import { resolveInternalLink } from "@/lib/security/redirect";

interface DashboardNotificationsCardProps {
  loading: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  onMarkRead: (id: number) => void;
}

function formatRelativeTime(raw: string | null | undefined): string {
  if (!raw?.trim()) return "";
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return "Vừa xong";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} giờ trước`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay} ngày trước`;
  return formatDate(raw);
}

export function DashboardNotificationsCard({
  loading,
  notifications,
  unreadCount,
  onMarkRead,
}: DashboardNotificationsCardProps) {
  return (
    <section
      aria-label="Thông báo KPI gần đây"
      className="ds-dash-card flex min-w-0 flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--ribbon-orange-border)] bg-[color-mix(in_srgb,var(--ribbon-orange-dot)_14%,var(--color-background-surface))] text-[var(--ribbon-orange-ink)]"
            aria-hidden="true"
          >
            <Bell className="h-3.5 w-3.5" />
          </span>
          <h2 className="text-base font-bold tracking-tight text-[var(--shell-sidebar-strong)]">Thông báo gần đây</h2>
          {!loading && unreadCount > 0 ? (
            <TagBadge label={`${unreadCount} mới`} tone="orange" />
          ) : null}
        </div>
        <Link
          href="/notifications"
          className="group inline-flex shrink-0 items-center gap-[3px] whitespace-nowrap text-[11.5px] font-bold text-accent no-underline transition-opacity duration-150"
        >
          <span>Tất cả</span>
          <ArrowRight
            className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-[3px]"
            aria-hidden="true"
          />
        </Link>
      </div>

      {loading ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Skeleton key={idx} height={48} radius={3} index={idx} />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="flex items-center gap-2 rounded-[10px] border border-dashed border-border bg-[color-mix(in_srgb,var(--color-background-muted)_55%,var(--color-background-surface))] px-3 py-3.5 text-xs text-secondary">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
          <span>Không có thông báo mới nào.</span>
        </div>
      ) : (
        <div className="flex flex-col border-t border-[color-mix(in_srgb,var(--color-border)_62%,transparent)]">
          {notifications.slice(0, 3).map((noti, idx) => {
            const href = resolveInternalLink(noti.linkNoti) ?? "/notifications";
            const relTime = formatRelativeTime(noti.createdAt);

            return (
              <Link
                key={noti.id}
                href={href}
                className={`ds-dash-rail-item-enter -mx-2 flex items-start gap-2.5 rounded-[9px] border-b border-[color-mix(in_srgb,var(--color-border)_50%,transparent)] px-2 py-2.5 no-underline transition-colors duration-150 last:border-b-transparent hover:bg-[color-mix(in_srgb,var(--color-background-muted)_68%,transparent)] ${
                  !noti.isRead
                    ? "bg-[color-mix(in_srgb,var(--color-accent-muted)_22%,transparent)]"
                    : "bg-transparent"
                }`}
                style={{ animationDelay: `${130 + idx * 50}ms` }}
                onClick={() => {
                  if (!noti.isRead) onMarkRead(noti.id);
                }}
              >
                <span
                  className={`mt-[5px] h-[7px] w-[7px] shrink-0 rounded-full ${
                    !noti.isRead
                      ? "bg-[var(--color-accent)] shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-accent)_22%,transparent)]"
                      : "bg-[var(--color-border-emphasized)]"
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p
                    className="m-0 line-clamp-2 text-xs font-semibold leading-[1.38] text-primary"
                    title={noti.message}
                  >
                    {noti.message}
                  </p>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-secondary">
                    {noti.userName ? (
                      <span className="truncate font-medium">{noti.userName}</span>
                    ) : null}
                    {noti.userName && relTime ? <span aria-hidden="true">·</span> : null}
                    {relTime ? <span className="shrink-0 tabular-nums">{relTime}</span> : null}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
