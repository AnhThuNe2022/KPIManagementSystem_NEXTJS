"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Avatar } from "@astryxdesign/core/Avatar";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import {
  Bot,
  ChevronDown,
  ChevronRight,
  Home,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  Moon,
  Sun,
  User,
} from "lucide-react";
import { useColorMode } from "@/components/ds";
import { NotificationBell } from "@/features/notifications/components/NotificationBell";
import { WorkspaceSwitcherButton } from "@/features/workspace/components/WorkspacePortal";
import { getInitials } from "@/lib/format/formatters";

export interface HeaderBreadcrumb {
  label: string;
  href?: string;
}

export function ExecutiveHeader({
  userName,
  breadcrumbs,
  isFullscreen,
  onToggleFullscreen,
  onOpenMobileNav,
  qaHidden,
  onToggleQa,
  onLogout,
}: {
  userName: string;
  breadcrumbs: HeaderBreadcrumb[];
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenMobileNav: () => void;
  qaHidden: boolean;
  onToggleQa: () => void;
  onLogout: () => void;
}) {
  const { resolvedMode, toggleMode } = useColorMode();

  const userMenuItems = [
    {
      id: "profile",
      label: "Thông tin cá nhân",
      icon: <User className="h-4 w-4" />,
      href: "/user/infor",
    },
    {
      id: "qa-assistant",
      label: qaHidden ? "Hiện Trợ lý Q&A" : "Ẩn Trợ lý Q&A",
      icon: <Bot className="h-4 w-4" />,
      onClick: onToggleQa,
    },
    { type: "divider" as const },
    {
      id: "logout",
      label: "Đăng xuất",
      icon: <LogOut className="h-4 w-4" />,
      variant: "destructive" as const,
      onClick: onLogout,
    },
  ];

  return (
    <header className="dcg-header">
      {/* Left: Mobile drawer button + Signature Deoca Brand Wedge */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Mở menu điều hướng"
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--surface-sheen-24)] bg-[var(--surface-sheen-14)] text-[var(--shell-on-wedge)] ds-interactive hover:bg-[var(--surface-sheen-24)] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <Link
          href="/dashboard"
          className="dcg-header-brand"
          aria-label="Đèo Cả KPI — Trang tổng quan"
        >
          <span className="dcg-header-logo">
            {/* Official Deoca Group logo — colors strictly unaltered */}
            <Image
              src="/brand/deoca-group.png"
              alt="DEOCA Group – Tập đoàn Đèo Cả"
              width={2000}
              height={897}
              priority
              className="h-full w-auto object-contain"
            />
          </span>
          <span className="dcg-header-brandText">
            <span className="dcg-header-title truncate">Hệ thống KPI</span>
          </span>
        </Link>
      </div>

      {/* Center: Executive Breadcrumbs */}
      {breadcrumbs.length > 0 ? (
        <nav
          aria-label="Đường dẫn trang"
          className="hidden min-w-0 flex-1 items-center text-xs text-secondary md:flex"
        >
          <ol className="flex min-w-0 items-center gap-1.5">
            <li className="shrink-0">
              <Link
                href="/dashboard"
                aria-label="Trang tổng quan"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-secondary ds-interactive hover:bg-overlay-hover hover:text-primary"
              >
                <Home className="h-3.5 w-3.5" />
              </Link>
            </li>
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <li
                  key={`${crumb.label}-${idx}`}
                  className={`flex min-w-0 items-center gap-1.5 ${
                    isLast ? "font-semibold text-primary" : "shrink-0 text-secondary"
                  }`}
                  aria-current={isLast ? "page" : undefined}
                >
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
                  {!isLast && crumb.href && crumb.href !== "#" ? (
                    <Link
                      href={crumb.href}
                      className="truncate rounded-md px-1.5 py-0.5 ds-interactive hover:bg-overlay-hover hover:text-primary"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="truncate" title={crumb.label}>
                      {crumb.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      ) : (
        <div className="hidden flex-1 md:block" />
      )}

      {/* Right: Workspace Switcher + Recessed Tools Well + Account Pill */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <WorkspaceSwitcherButton />
        <div className="dcg-header-tools">
          <NotificationBell triggerClassName="dcg-header-toolBtn" />

          <button
            type="button"
            onClick={toggleMode}
            className="dcg-header-toolBtn"
            aria-label={
              resolvedMode === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"
            }
            title={resolvedMode === "dark" ? "Giao diện sáng" : "Giao diện tối"}
          >
            {resolvedMode === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            data-active={isFullscreen}
            className="dcg-header-toolBtn hidden lg:grid"
            aria-label={isFullscreen ? "Hiện lại thanh điều hướng" : "Chế độ tập trung (ẩn sidebar)"}
            title={isFullscreen ? "Hiện lại thanh điều hướng (Esc)" : "Chế độ tập trung toàn màn hình"}
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="dcg-header-account">
          <DropdownMenu
            items={userMenuItems}
            alignment="end"
            placement="below"
            hasChevron={false}
            renderTrigger={(triggerProps) => (
              <button
                ref={triggerProps.ref}
                id={triggerProps.id}
                type="button"
                onClick={triggerProps.onClick}
                aria-expanded={triggerProps["aria-expanded"]}
                aria-haspopup={triggerProps["aria-haspopup"]}
                aria-controls={triggerProps["aria-controls"]}
                className="dcg-header-userBtn"
              >
                <Avatar name={getInitials(userName)} size="sm" shape="circle" />
                <div className="hidden min-w-0 flex-col sm:flex">
                  <span className="max-w-[148px] truncate text-xs font-bold leading-tight text-primary">
                    {userName}
                  </span>
                  <span className="text-xs leading-tight text-secondary">Tài khoản DCG</span>
                </div>
                <ChevronDown className="hidden h-3.5 w-3.5 text-secondary sm:block" />
              </button>
            )}
          />
        </div>
      </div>
    </header>
  );
}
