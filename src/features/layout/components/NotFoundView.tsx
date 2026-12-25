"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Home } from "lucide-react";
import { AppButton } from "@/components/ds";

export interface NotFoundViewProps {
  fullScreen?: boolean;
}

export function NotFoundView({ fullScreen = false }: NotFoundViewProps) {
  const router = useRouter();

  const card = (
    <section
      className={[
        "relative flex w-full items-center justify-center overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-background-card)] px-6 py-12 shadow-[0_1px_3px_0_color-mix(in_srgb,var(--shell-shadow-soft)_65%,transparent)] sm:px-12",
        fullScreen
          ? "min-h-[420px] max-w-2xl"
          : "min-h-[calc(100dvh-var(--shell-header-height,60px)-32px)]",
      ].join(" ")}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <span className="absolute -right-16 -top-20 h-64 w-64 rounded-full border border-[color-mix(in_srgb,var(--color-accent)_18%,transparent)] sm:h-80 sm:w-80" />
        <span className="absolute -bottom-28 -left-20 h-72 w-72 rounded-full border border-[color-mix(in_srgb,var(--deoca-red)_16%,transparent)] sm:h-96 sm:w-96" />
        <span className="absolute left-[22%] top-[24%] h-3 w-3 rounded-full bg-[color-mix(in_srgb,var(--color-accent)_65%,transparent)]" />
        <span className="absolute bottom-[24%] right-[25%] h-2 w-2 rounded-full bg-[color-mix(in_srgb,var(--deoca-red)_65%,transparent)]" />
      </div>

      <div className="relative z-10 max-w-xl text-center">
        <p className="font-mono text-7xl font-black tracking-[-0.06em] text-[var(--wp-brand-title-fg)] sm:text-9xl">
          404
        </p>
        <div className="mx-auto mt-3 h-1 w-16 rounded-full bg-gradient-to-r from-[var(--deoca-blue)] to-[var(--deoca-red)]" />
        <h1 className="mt-6 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
          Không tìm thấy trang
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-secondary sm:text-base">
          Đường dẫn bạn vừa truy cập không tồn tại hoặc đã được thay đổi. Hãy quay về Dashboard để
          tiếp tục.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <AppButton
            variant="secondary"
            label="Quay lại"
            icon={<ArrowLeft className="h-4 w-4" />}
            onClick={() => router.back()}
          />
          <AppButton
            variant="primary"
            label="Về Dashboard"
            icon={<Home className="h-4 w-4" />}
            onClick={() => router.push("/dashboard")}
          />
        </div>
      </div>
    </section>
  );

  if (fullScreen) {
    return (
      <main className="flex min-h-dvh w-full items-center justify-center bg-body p-6">
        {card}
      </main>
    );
  }

  return <div className="w-full px-3.5 py-3 md:pl-3 md:pr-[14px]">{card}</div>;
}
