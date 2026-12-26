"use client";

import React from "react";
import Image from "next/image";
import { ArrowUpRight, Moon, ShieldCheck, Sun } from "lucide-react";
import { AppIconButton, useColorMode } from "@/components/ds";
import { AuthArtworkStage } from "@/features/auth/components/AuthArtworkStage";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const { resolvedMode, toggleMode } = useColorMode();

  return (
    <main className="ds-auth-canvas relative isolate min-h-dvh w-full overflow-x-clip bg-[var(--auth-paper)] text-[var(--auth-ink-navy)]">
      <div className="ds-auth-frame w-full">
        {/* Cột trái: Bố cục giấy dó hiện đại liền mạch với mép giấy xé bên phải */}
        <section
          className="ds-auth-panel relative isolate flex min-w-0 flex-col px-6 py-7 sm:px-10 sm:py-8 lg:px-[clamp(34px,4.2vw,68px)] lg:py-[clamp(26px,4dvh,48px)]"
          id="login-panel"
          aria-labelledby="auth-heading"
        >
          <div className="relative z-10 mx-auto flex w-full max-w-[456px] flex-1 flex-col justify-between gap-5">
            {/* Thanh đầu: Logo Đèo Cả + Trang chủ + Nút đổi giao diện Sáng/Tối */}
            <header className="flex items-center justify-between gap-3">
              <a
                href="https://deoca.vn/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Website Tập đoàn Đèo Cả (mở tab mới)"
                className="ds-auth-logo inline-flex shrink-0 items-center rounded-xl transition-transform duration-150 hover:-translate-y-0.5"
              >
                <Image
                  src="/brand/deoca-group.svg"
                  alt="DEOCA Group – Tập đoàn Đèo Cả"
                  width={960}
                  height={389}
                  className="h-auto w-[120px] sm:w-[134px]"
                  priority
                />
              </a>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <a
                  href="https://deoca.vn/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold text-[var(--auth-ink-home)] transition-colors hover:bg-[var(--auth-pill-bg)] hover:text-[var(--auth-blue)]"
                >
                  <span>Trang chủ</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
                </a>
                <AppIconButton
                  label={
                    resolvedMode === "dark"
                      ? "Chuyển sang giao diện sáng"
                      : "Chuyển sang giao diện tối"
                  }
                  variant="ghost"
                  size="sm"
                  icon={
                    resolvedMode === "dark" ? (
                      <Sun className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Moon className="h-4 w-4" aria-hidden="true" />
                    )
                  }
                  onClick={toggleMode}
                />
              </div>
            </header>

            {/* Khối biểu mẫu kính mờ nổi dịu đồng bộ sắc độ với sân khấu bên phải */}
            <div className="my-auto py-1">
              <div className="ds-auth-glass relative isolate overflow-hidden rounded-[24px] p-6 sm:p-8">
                {children}

                <div className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-[var(--auth-rule)] pt-4 text-[12.5px] text-[var(--auth-ink-contact)]">
                  <ShieldCheck
                    className="h-4 w-4 shrink-0 text-[var(--auth-blue)]"
                    aria-hidden="true"
                  />
                  <span>Kết nối nội bộ</span>
                  <span className="text-[var(--auth-separator)]" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    Hỗ trợ:{" "}
                    <a
                      href="mailto:hotro@deoca.vn"
                      className="font-semibold text-[var(--auth-ink-navy)] underline-offset-4 hover:text-[var(--auth-blue)] hover:underline"
                    >
                      hotro@deoca.vn
                    </a>
                  </span>
                </div>
              </div>
            </div>

            {/* Chân trang gọn hiện đại */}
            <footer className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[12px] text-[var(--auth-ink-muted)]">
              <span>© {new Date().getFullYear()} Tập đoàn Đèo Cả</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--auth-ink-home)]">
                <span>Nghĩ khác biệt, tạo cách biệt</span>
                <span className="text-[var(--auth-red)]" aria-hidden="true">
                  ↗
                </span>
              </span>
            </footer>
          </div>
        </section>

        {/* Cột phải: Sân khấu minh họa tương tác trang Đăng nhập */}
        <AuthArtworkStage className="ds-auth-stage" />
      </div>
    </main>
  );
}
