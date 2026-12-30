"use client";

import React, { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Banner } from "@astryxdesign/core/Banner";
import { ArrowLeft, ArrowRight, Check, Mail } from "lucide-react";
import {
  AppButton,
  AppForm,
  AppPasswordInput,
  AppTextInput,
  useAppToast,
} from "@/components/ds";
import { useAuth } from "@/features/auth/AuthProvider";
import { useLoginTransition } from "@/features/auth/LoginTransitionProvider";
import { statusOptionsApi } from "@/features/evaluation/services/statusOptionsApi";
import { clearWorkspaceCache } from "@/features/workspace/workspaces";
import { safeInternalRedirect } from "@/lib/security/redirect";

export function LoginView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refresh } = useAuth();
  const { startLoginTransition, cancelLoginTransition } = useLoginTransition();
  const toast = useAppToast();

  const targetPath = useMemo(
    () => safeInternalRedirect(searchParams.get("next"), "/dashboard"),
    [searchParams],
  );

  const [mode, setMode] = useState<"login" | "forgot">(
    searchParams.get("forgot") === "1" ? "forgot" : "login",
  );
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [forgotEmail, setForgotEmail] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(
    searchParams.get("reset") === "success"
      ? "Đã đổi mật khẩu. Hãy đăng nhập bằng mật khẩu mới."
      : null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const formData = new FormData(e.currentTarget);
    const domUsername = String(formData.get("username") ?? "");
    const domPassword = String(formData.get("password") ?? "");
    const rawUsername = domUsername || username;
    const rawPassword = domPassword || password;
    if (domUsername && domUsername !== username) setUsername(domUsername);
    if (domPassword && domPassword !== password) setPassword(domPassword);

    const nextFieldErrors: { username?: string; password?: string } = {};
    if (!rawUsername.trim()) nextFieldErrors.username = "Vui lòng nhập email hoặc tên đăng nhập.";
    if (!rawPassword) nextFieldErrors.password = "Vui lòng nhập mật khẩu.";
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }
    setFieldErrors({});

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username: rawUsername.trim(), password: rawPassword }),
      });

      const data = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!response.ok || !data.ok) {
        setError(data.message || "Tên đăng nhập hoặc mật khẩu không chính xác.");
        return;
      }

      clearWorkspaceCache();
      statusOptionsApi.clearCache();
      const nextUser = await refresh();
      setAuthenticated(true);
      startLoginTransition({
        userName: nextUser?.username || rawUsername.trim(),
        isReturnToPage: targetPath !== "/dashboard",
        targetPath,
      });
      router.replace(targetPath);
      router.refresh();
    } catch {
      cancelLoginTransition();
      setAuthenticated(false);
      setError("Không thể kết nối tới máy chủ. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    const formData = new FormData(e.currentTarget);
    const domEmail = String(formData.get("email") ?? "");
    const rawEmail = domEmail || forgotEmail;
    if (domEmail && domEmail !== forgotEmail) setForgotEmail(domEmail);

    if (!rawEmail.trim()) {
      setError("Vui lòng nhập địa chỉ email đã đăng ký.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ Email: rawEmail.trim() }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) {
        setError(data.message || "Không thể gửi yêu cầu khôi phục mật khẩu.");
        return;
      }
      setInfoMessage(
        data.message ||
          "Nếu email khớp với tài khoản, bạn sẽ nhận được liên kết có hiệu lực trong 10 phút.",
      );
      toast("success", "Đã gửi yêu cầu khôi phục mật khẩu.");
    } catch {
      setError("Không thể kết nối tới máy chủ. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  if (mode === "forgot") {
    return (
      <div className="ds-fade-in flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <span className="ds-auth-pill inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 text-[12px] font-bold text-[var(--auth-ink-summary)]">
            <span className="ds-auth-pill-dot h-2 w-2 rounded-full" aria-hidden="true" />
            Khôi phục quyền truy cập
          </span>
          <h1
            id="auth-heading"
            className="m-0 pt-0.5 text-[28px] font-extrabold leading-[1.15] tracking-[-0.032em] text-[var(--auth-ink-heading)] sm:text-[32px]"
          >
            Quên mật khẩu
          </h1>
          <p className="m-0 text-[14px] leading-relaxed text-[var(--auth-ink-summary)]">
            Nhập email tài khoản để nhận liên kết đặt lại mật khẩu.
          </p>
        </div>

        {infoMessage ? (
          <Banner status="success" title="Đã gửi yêu cầu" description={infoMessage} />
        ) : null}
        {error ? <Banner status="error" title="Không thể thực hiện" description={error} /> : null}

        <form onSubmit={handleForgotPassword} method="post" className="flex flex-col gap-4" noValidate>
          <AppForm>
            <AppTextInput
              label="Email đã đăng ký"
              name="email"
              type="email"
              size="lg"
              value={forgotEmail}
              onChange={(val) => {
                setForgotEmail(val);
                setError(null);
                setInfoMessage(null);
              }}
              placeholder="nguyen.van.a@deoca.vn"
              autoComplete="email"
              isDisabled={submitting}
            />
          </AppForm>

          <div className="ds-auth-submit pt-1">
            <AppButton
              type="submit"
              label={submitting ? "Đang gửi yêu cầu..." : "Gửi email đặt lại"}
              variant="primary"
              size="lg"
              width="100%"
              endContent={<Mail className="h-[18px] w-[18px]" />}
              isLoading={submitting}
              isDisabled={submitting}
            />
          </div>
        </form>

        <div className="flex items-center">
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              setError(null);
              setInfoMessage(null);
              setMode("login");
            }}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--auth-blue)] transition-colors hover:underline disabled:opacity-50"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Quay lại đăng nhập</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="ds-fade-in flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <span className="ds-auth-pill inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 text-[12px] font-bold text-[var(--auth-ink-summary)]">
          <span className="ds-auth-pill-dot h-2 w-2 rounded-full" aria-hidden="true" />
          KPI Workspace · Nội bộ
        </span>
        <h1
          id="auth-heading"
          className="m-0 pt-0.5 text-[32px] font-extrabold leading-[1.12] tracking-[-0.035em] text-[var(--auth-ink-heading)] sm:text-[36px]"
        >
          Đăng nhập
        </h1>
        <p className="m-0 text-[14px] leading-relaxed text-[var(--auth-ink-summary)]">
          Chào mừng trở lại — Hệ thống Quản lý Đánh giá KPI Đèo Cả.
        </p>
      </div>

      {infoMessage ? (
        <Banner status="success" title="Thông báo" description={infoMessage} />
      ) : null}
      {error ? <Banner status="error" title="Đăng nhập thất bại" description={error} /> : null}

      <form onSubmit={handleLogin} method="post" className="flex flex-col gap-4" noValidate>
        <AppForm>
          <AppTextInput
            label="Email hoặc tên đăng nhập"
            name="username"
            size="lg"
            value={username}
            onChange={(val) => {
              setUsername(val);
              setFieldErrors((prev) => ({ ...prev, username: undefined }));
            }}
            placeholder="nguyen.van.a@deoca.vn"
            autoComplete="username"
            isDisabled={submitting || authenticated}
            error={fieldErrors.username}
          />

          <div className="relative w-full">
            <button
              type="button"
              disabled={submitting || authenticated}
              onClick={() => {
                setError(null);
                setInfoMessage(null);
                setFieldErrors({});
                setPassword("");
                if (username.includes("@")) setForgotEmail(username.trim());
                setMode("forgot");
              }}
              className="absolute right-0 top-[1px] z-10 text-[13px] font-semibold leading-5 text-[var(--auth-blue)] transition-opacity hover:underline disabled:opacity-50"
            >
              Quên mật khẩu?
            </button>

            <AppPasswordInput
              label="Mật khẩu"
              name="password"
              size="lg"
              value={password}
              onChange={(val) => {
                setPassword(val);
                setFieldErrors((prev) => ({ ...prev, password: undefined }));
              }}
              placeholder="Nhập mật khẩu"
              autoComplete="current-password"
              isDisabled={submitting || authenticated}
              error={fieldErrors.password}
            />
          </div>
        </AppForm>

        <div className="ds-auth-submit pt-1">
          <AppButton
            type="submit"
            label={
              authenticated
                ? "Đăng nhập thành công"
                : submitting
                  ? "Đang đăng nhập..."
                  : "Đăng nhập"
            }
            variant="primary"
            size="lg"
            width="100%"
            endContent={
              authenticated ? (
                <Check className="h-[18px] w-[18px]" />
              ) : (
                <ArrowRight className="h-[18px] w-[18px]" />
              )
            }
            isLoading={submitting && !authenticated}
            isDisabled={submitting || authenticated}
          />
        </div>
      </form>
    </div>
  );
}
