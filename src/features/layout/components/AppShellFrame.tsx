"use client";

import React, { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { NavigationDrawer } from "@/components/ds";
import { useAuth } from "@/features/auth/AuthProvider";
import { useMyMenus } from "@/features/menus/components/MenuAccessGuard";
import { findMenuBreadcrumbTrail, normalizeMenuHref } from "@/features/menus/menuTree";
import { ExecutiveHeader, type HeaderBreadcrumb } from "./ExecutiveHeader";
import { ExecutiveSidebar } from "./ExecutiveSidebar";
import { QaAssistantWidget } from "./QaAssistantWidget";

const SIDEBAR_COLLAPSED_STORAGE_KEY = "dcg-sidebar-collapsed";
const QA_HIDDEN_STORAGE_KEY = "dcg-qa-assistant-hidden";

const FALLBACK_BREADCRUMBS: Record<string, HeaderBreadcrumb[]> = {
  "/dashboard": [{ label: "Tổng quan" }],
  "/dashboard2": [{ label: "Tổng quan" }, { label: "Dashboard tiêu chuẩn" }],
  "/my/evaluation": [{ label: "Đánh giá" }, { label: "Đánh giá của tôi" }],
  "/user/infor": [{ label: "Thông tin chung" }, { label: "Tài khoản cá nhân" }],
  "/notifications": [{ label: "Thông báo" }],
  "/departments": [{ label: "Cơ cấu tổ chức" }, { label: "Phòng ban" }],
  "/condition-assignments": [{ label: "Quản lý" }, { label: "Phân quyền điều kiện" }],
  "/admin/menu": [{ label: "Quản trị" }, { label: "Quản lý Menu" }],
  "/admin/permission": [{ label: "Quản trị" }, { label: "Phân quyền RBAC" }],
  "/admin/userinfor": [{ label: "Quản trị hệ thống" }, { label: "Quản lý nhân viên" }],
  "/employees/import": [
    { label: "Quản trị hệ thống" },
    { label: "Quản lý nhân viên", href: "/admin/UserInfor" },
    { label: "Import nhân viên" },
  ],
  "/admin/evaluationlist": [{ label: "Nhân sự" }, { label: "Danh sách đánh giá toàn hệ thống" }],
  "/admin/sendemailalert": [{ label: "Quản trị" }, { label: "Gửi email thông báo" }],
  "/admin/background-jobs": [{ label: "Quản trị" }, { label: "Giám sát tác vụ nền" }],
  "/b2-salary-evaluation": [{ label: "Đánh giá P2" }],
  "/manager/pending": [{ label: "Quản lý" }, { label: "Chờ quản lý duyệt" }],
  "/manager/reviewed": [{ label: "Quản lý" }, { label: "Quản lý đã duyệt" }],
  "/manager/kpi-evaluation-periods": [{ label: "Quản lý" }, { label: "Kỳ đánh giá KPI" }],
  "/hr/pending": [{ label: "Nhân sự" }, { label: "HR chờ duyệt" }],
  "/hr/reviewed": [{ label: "Nhân sự" }, { label: "HR đã duyệt" }],
  "/hr/reports": [{ label: "Nhân sự" }, { label: "Báo cáo KPI nhân sự" }],
  "/hr/statistical": [{ label: "Báo cáo - Thống kê" }, { label: "Thống kê & Xếp hạng KPI" }],
  "/kpievaluation": [{ label: "Tự đánh giá KPI" }],
  "/summary/summary-list/hrsummary": [{ label: "Tổng hợp KPI" }, { label: "Tổng hợp HR" }],
  "/summary/summary-list/summarydirector": [{ label: "Tổng hợp KPI" }, { label: "Tổng hợp Giám đốc" }],
  "/summary/summary-list/summaryverticalmanager": [{ label: "Tổng hợp KPI" }, { label: "Tổng hợp QL ngành dọc" }],
  "/summary/summary-list-history/hrsummary": [{ label: "Tổng hợp KPI" }, { label: "Lịch sử tổng hợp HR" }],
  "/summary/summary-list-history/summarydirector": [{ label: "Tổng hợp KPI" }, { label: "Lịch sử tổng hợp Giám đốc" }],
  "/summary/summary-list-history/summaryverticalmanager": [{ label: "Tổng hợp KPI" }, { label: "Lịch sử tổng hợp QL ngành dọc" }],
};

export function AppShellFrame({
  userName,
  children,
}: {
  userName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname() || "/dashboard";
  const normalizedPathname = (pathname.replace(/\/+$/, "") || "/").toLowerCase();
  const router = useRouter();
  const { logout } = useAuth();
  const { navigation, activeWorkspaceName, isLoading, error, reload } = useMyMenus();

  const [collapsed, setCollapsed] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [qaHidden, setQaHidden] = useState(true);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === "true");
      setQaHidden(window.localStorage.getItem(QA_HIDDEN_STORAGE_KEY) === "true");
    } catch {
      setQaHidden(false);
    }
  }, []);

  const toggleQa = () => {
    setQaHidden((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(QA_HIDDEN_STORAGE_KEY, String(next));
      } catch {
        // Vẫn cho phép bật/tắt khi trình duyệt chặn lưu tùy chọn.
      }
      return next;
    });
  };

  const handleToggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      if (!next) setFullscreen(false);
      try {
        if (typeof window !== "undefined" && typeof window.localStorage?.setItem === "function") {
          window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(next));
        }
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const handleToggleFullscreen = () => {
    setFullscreen((prev) => {
      const next = !prev;
      if (next) setCollapsed(true);
      return next;
    });
  };

  const breadcrumbs = useMemo<HeaderBreadcrumb[]>(() => {
    const trail = findMenuBreadcrumbTrail(navigation, pathname);
    if (trail.length > 0) {
      return trail.map((node) => ({
        label: node.title,
        href: node.url ? normalizeMenuHref(node.url) : undefined,
      }));
    }
    if (normalizedPathname.startsWith("/summary/summary-list-detail/hrsummary")) {
      return [
        { label: "HR tổng hợp", href: "/summary/summary-list/HrSummary" },
        { label: "Chi tiết tổng hợp" },
      ];
    }
    if (normalizedPathname.startsWith("/summary/summary-list-detail/summarydirector")) {
      return [
        { label: "Tổng hợp cấp cao", href: "/summary/summary-list/SummaryDirector" },
        { label: "Chi tiết tổng hợp" },
      ];
    }
    if (normalizedPathname.startsWith("/summary/summary-list-detail/summaryverticalmanager")) {
      return [
        { label: "Tổng hợp QL ngành dọc", href: "/summary/summary-list/SummaryVerticalManager" },
        { label: "Chi tiết tổng hợp" },
      ];
    }
    if (normalizedPathname.startsWith("/summary/summary-list-detail-history/hrsummary")) {
      return [
        { label: "Lịch sử tổng hợp HR", href: "/summary/summary-list-history/HrSummary" },
        { label: "Chi tiết lịch sử tổng hợp" },
      ];
    }
    if (normalizedPathname.startsWith("/summary/summary-list-detail-history/summarydirector")) {
      return [
        {
          label: "Lịch sử tổng hợp cấp cao",
          href: "/summary/summary-list-history/SummaryDirector",
        },
        { label: "Chi tiết lịch sử tổng hợp" },
      ];
    }
    if (
      normalizedPathname.startsWith(
        "/summary/summary-list-detail-history/summaryverticalmanager",
      )
    ) {
      return [
        {
          label: "Lịch sử tổng hợp QL ngành dọc",
          href: "/summary/summary-list-history/SummaryVerticalManager",
        },
        { label: "Chi tiết lịch sử tổng hợp" },
      ];
    }
    if (normalizedPathname.startsWith("/kpievaluation/")) {
      return [
        { label: "Đánh giá của tôi", href: "/my/evaluation" },
        { label: "Thực hiện đánh giá KPI" },
      ];
    }
    if (normalizedPathname.startsWith("/evaluationdetail/")) {
      return [
        { label: "Đánh giá KPI", href: "/my/evaluation" },
        { label: "Chi tiết đánh giá KPI" },
      ];
    }
    if (normalizedPathname.startsWith("/p2evaluationdetail/")) {
      return [
        { label: "Đánh giá P2", href: "/b2-salary-evaluation" },
        { label: "Chi tiết đánh giá P2" },
      ];
    }
    if (normalizedPathname.startsWith("/manager/review/")) {
      return [
        { label: "Chờ quản lý duyệt", href: "/manager/pending" },
        { label: "Phê duyệt đánh giá KPI" },
      ];
    }
    if (normalizedPathname.startsWith("/hr/review/")) {
      return [
        { label: "HR chờ duyệt", href: "/hr/pending" },
        { label: "HR phê duyệt đánh giá KPI" },
      ];
    }
    return FALLBACK_BREADCRUMBS[normalizedPathname] ?? [];
  }, [navigation, normalizedPathname, pathname]);

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
    router.refresh();
  };

  return (
    <div className="dcg-shell">
      <ExecutiveHeader
        userName={userName}
        breadcrumbs={breadcrumbs}
        isFullscreen={fullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        onOpenMobileNav={() => setMobileOpen(true)}
        qaHidden={qaHidden}
        onToggleQa={toggleQa}
        onLogout={() => void handleLogout()}
      />

      <div className="flex min-w-0 items-start">
        <ExecutiveSidebar
          navigation={navigation}
          workspaceName={activeWorkspaceName}
          loading={isLoading}
          error={error}
          onReload={reload}
          normalizedPathname={normalizedPathname}
          collapsed={collapsed}
          fullscreen={fullscreen}
          onToggleCollapse={handleToggleCollapse}
          onEnterFullscreen={() => {
            setCollapsed(true);
            setFullscreen(true);
          }}
          onExitFullscreen={() => setFullscreen(false)}
        />

        <main className="min-w-0 flex-1 overflow-x-clip">{children}</main>
      </div>

      {/* Responsive Mobile Navigation Drawer backed by Astryx Drawer */}
      <NavigationDrawer
        isOpen={mobileOpen}
        onOpenChange={setMobileOpen}
        label="Menu điều hướng Đèo Cả KPI"
        width={284}
      >
        <ExecutiveSidebar
          navigation={navigation}
          workspaceName={activeWorkspaceName}
          loading={isLoading}
          error={error}
          onReload={reload}
          normalizedPathname={normalizedPathname}
          collapsed={false}
          fullscreen={false}
          onToggleCollapse={() => setMobileOpen(false)}
          onEnterFullscreen={() => {}}
          onExitFullscreen={() => {}}
          isMobileVariant
          onMobileClose={() => setMobileOpen(false)}
        />
      </NavigationDrawer>
      {!qaHidden && <QaAssistantWidget onDismiss={toggleQa} />}
    </div>
  );
}
