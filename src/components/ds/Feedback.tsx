"use client";

import React, { useCallback, type ReactNode } from "react";
import Image from "next/image";
import { Banner } from "@astryxdesign/core/Banner";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { useToast } from "@astryxdesign/core/Toast";
import { AlertTriangle, Check, CircleAlert, Info, RotateCw, X } from "lucide-react";
import { AppButton } from "./Buttons";

export type AppToastTone = "success" | "error" | "warning" | "info";

const toastStyles = {
  success: { icon: Check, title: "", duration: 2400 },
  info: { icon: Info, title: "", duration: 4000 },
  warning: { icon: AlertTriangle, title: "Cần kiểm tra", duration: 4800 },
  error: { icon: CircleAlert, title: "Thao tác chưa hoàn tất", duration: 0 },
};

type AppToastOptions = {
  uniqueID?: string;
  title?: string;
  onRetry?: () => void;
};

export function useAppToast() {
  const showToast = useToast();

  return useCallback(
    (tone: AppToastTone, message: string, options?: string | AppToastOptions) => {
      const { icon: Icon, title: defaultTitle, duration } = toastStyles[tone];
      const { uniqueID, title = defaultTitle, onRetry } =
        typeof options === "string" ? { uniqueID: options } : options ?? {};
      const compact = !title && !onRetry;

      return showToast({
        body: message,
        type: tone === "error" ? "error" : "info",
        isAutoHide: tone !== "error",
        autoHideDuration: duration,
        uniqueID: uniqueID ?? `${tone}:${message}`,
        collisionBehavior: "overwrite",
        renderContent: ({ body, dismiss }) => (
          <div
            data-tone={tone}
            data-compact={compact}
            className={`ds-toast flex text-sm ${compact ? "items-center gap-2.5 px-2.5 py-2" : "items-start gap-3 p-4"}`}
          >
            <span className={`ds-toast-icon grid shrink-0 place-items-center ${compact ? "size-8 rounded-full" : "size-9 rounded-xl"}`}>
              <Icon aria-hidden="true" className="size-5" strokeWidth={tone === "success" ? 3 : 2.2} />
            </span>
            <div className="max-h-[40dvh] min-w-0 flex-1 overflow-y-auto [overflow-wrap:anywhere]">
              <div className="text-[0.9375rem] font-extrabold leading-snug">{title || body}</div>
              {title && <div className="mt-1 text-[0.8125rem] font-medium leading-5 text-secondary">{body}</div>}
              {onRetry && (
                <button
                  type="button"
                  onClick={() => {
                    dismiss();
                    onRetry();
                  }}
                  className="ds-interactive mt-1.5 inline-flex min-h-8 items-center gap-1.5 rounded-md text-[0.8125rem] font-bold text-accent hover:underline focus-visible:outline-offset-[-2px]"
                >
                  <RotateCw aria-hidden="true" className="size-3.5" />
                  Thử lại
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Đóng thông báo"
              className={`ds-interactive grid size-8 shrink-0 place-items-center rounded-full text-secondary hover:bg-muted ${compact ? "" : "-mt-1 -mr-1"}`}
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>
        ),
      });
    },
    [showToast],
  );
}

export function InlineErrorBanner({
  title = "Không tải được dữ liệu",
  message,
  onRetry,
  isUnauthorized = false,
  loginNextPath,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  isUnauthorized?: boolean;
  loginNextPath?: string;
}) {
  return (
    <div className="ds-fade-in">
      <Banner
        status="error"
        title={title}
        description={message}
        endContent={
          <div className="flex items-center gap-2">
            {isUnauthorized ? (
              <AppButton
                label="Đăng nhập lại"
                variant="primary"
                size="sm"
                href={loginNextPath ? `/login?next=${encodeURIComponent(loginNextPath)}` : "/login"}
              />
            ) : null}
            {onRetry ? (
              <AppButton label="Thử lại" variant="secondary" size="sm" onClick={onRetry} />
            ) : null}
          </div>
        }
      />
    </div>
  );
}

export function AppEmptyState({
  title,
  description,
  icon,
  actions,
  isCompact = false,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  isCompact?: boolean;
}) {
  return (
    <div className="py-6 ds-fade-in">
      <EmptyState
        title={title}
        description={description}
        icon={icon}
        actions={actions}
        isCompact={isCompact}
      />
    </div>
  );
}

export function TunnelLoader() {
  return (
    <div
      aria-hidden="true"
      className="ds-tunnel-loader relative aspect-[4/1] w-full overflow-hidden rounded-b-lg"
    >
      <div className="ds-tunnel-drive absolute inset-0">
        <div className="ds-tunnel-truck absolute bottom-[17.857%] left-0 aspect-[2/1] w-[21.429%]">
          <Image
            src="/brand/deoca-icon.svg"
            alt=""
            width={12}
            height={12}
            loading="eager"
            className="absolute top-[37.5%] left-[34.375%] h-auto w-1/4 -translate-x-1/2 -translate-y-1/2 [image-rendering:auto]"
          />
        </div>
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 6, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div className="relative flex flex-col gap-3 p-4" role="status" aria-busy="true" aria-label="Đang tải dữ liệu">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div
          key={rIdx}
          className="grid gap-3"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columns }).map((__, cIdx) => (
            <Skeleton key={cIdx} height={20} width="100%" index={rIdx + cIdx} />
          ))}
        </div>
      ))}
      {rows >= 4 && (
        <div className="ds-loading-feedback pointer-events-none absolute inset-0 grid grid-cols-1 place-items-center px-3">
          <div className="ds-loading-table-scene relative w-full max-w-[264px]">
            <TunnelLoader />
          </div>
        </div>
      )}
    </div>
  );
}

export function LoadingOverlay({ label = "Đang tải...", page = false }: { label?: string; page?: boolean }) {
  return (
    <div
      className={`ds-loading-feedback flex min-w-0 flex-col items-center justify-center px-3 text-center text-secondary ${page ? "ds-loading-page flex-1 gap-2 py-1" : "min-h-48 gap-3 py-5"}`}
      role="status"
    >
      <div className={page ? "w-full max-w-[min(384px,60dvh)]" : "w-full max-w-[288px]"}>
        <TunnelLoader />
      </div>
      <span className="text-sm [overflow-wrap:anywhere]">{label}</span>
    </div>
  );
}

export function ExportProgressBar({
  label,
  value,
  isIndeterminate = false,
  onCancel,
}: {
  label: string;
  value: number;
  isIndeterminate?: boolean;
  onCancel?: () => void;
}) {
  return (
    <div className="flex items-center gap-4 rounded-lg border border-border bg-surface px-4 py-3 shadow-sm ds-fade-in">
      <div className="flex-1 min-w-0">
        <ProgressBar
          label={label}
          value={value}
          max={100}
          hasValueLabel={!isIndeterminate}
          isIndeterminate={isIndeterminate}
          variant={value >= 100 ? "success" : "accent"}
        />
      </div>
      {onCancel ? (
        <AppButton label="Hủy" variant="secondary" size="sm" onClick={onCancel} />
      ) : null}
    </div>
  );
}
