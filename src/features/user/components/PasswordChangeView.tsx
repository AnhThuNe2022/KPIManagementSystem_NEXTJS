"use client";

import React, { useMemo, useState } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Check, Lock, ShieldCheck } from "lucide-react";
import {
  AppButton,
  AppForm,
  AppPasswordInput,
  AppTextInput,
  InlineErrorBanner,
  useAppToast,
} from "@/components/ds";
import { getErrorMessage } from "@/lib/http/request";
import { userApi } from "../services/userApi";
import type { ChangePasswordDto } from "../types";

type PasswordMethod = "kpi" | "cms";

export function PasswordChangeView({
  userId,
  isAdmin = false,
  bare = false,
  onPasswordSubmit,
}: {
  userId: string;
  isAdmin?: boolean;
  bare?: boolean;
  onPasswordSubmit?: (payload: ChangePasswordDto) => Promise<void>;
}) {
  const showToast = useAppToast();

  const [method, setMethod] = useState<PasswordMethod>("kpi");
  const [cmsUsername, setCmsUsername] = useState("");
  const [cmsPassword, setCmsPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const strengthChecks = useMemo(
    () => [
      { label: "Từ 8 ký tự trở lên", passed: newPassword.length >= 8 },
      { label: "Có chữ in hoa (A–Z)", passed: /[A-Z]/.test(newPassword) },
      { label: "Có chữ số (0–9)", passed: /\d/.test(newPassword) },
      { label: "Có ký tự đặc biệt", passed: /[^A-Za-z0-9]/.test(newPassword) },
    ],
    [newPassword],
  );

  const strengthScore = strengthChecks.filter((c) => c.passed).length;
  const strengthLabel = strengthScore <= 1 ? "Yếu" : strengthScore <= 2 ? "Trung bình" : "Mạnh";
  const strengthBarClass =
    strengthScore <= 1 ? "bg-error" : strengthScore <= 2 ? "bg-warning" : "bg-success";
  const strengthTextClass =
    strengthScore <= 1 ? "text-error" : strengthScore <= 2 ? "text-warning" : "text-success";

  const handleMethodChange = (next: string) => {
    const parsed: PasswordMethod = next === "cms" ? "cms" : "kpi";
    setMethod(parsed);
    setErrors({});
    setServerError(null);
    if (parsed === "cms") {
      setCurrentPassword("");
    } else {
      setCmsUsername("");
      setCmsPassword("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setServerError(null);
    const nextErrors: Record<string, string> = {};

    if (!isAdmin && method === "kpi" && !currentPassword.trim()) {
      nextErrors.currentPassword = "Vui lòng nhập mật khẩu KPI hiện tại.";
    }
    if (!isAdmin && method === "cms") {
      if (!cmsUsername.trim()) nextErrors.cmsUsername = "Vui lòng nhập tên người dùng CMS.";
      if (!cmsPassword.trim()) nextErrors.cmsPassword = "Vui lòng nhập mật khẩu CMS.";
    }
    if (!newPassword.trim()) {
      nextErrors.newPassword = "Vui lòng nhập mật khẩu mới.";
    } else if (newPassword.length < 6) {
      nextErrors.newPassword = "Mật khẩu mới cần ít nhất 6 ký tự.";
    } else if (!isAdmin && method === "kpi" && currentPassword && newPassword === currentPassword) {
      nextErrors.newPassword = "Mật khẩu mới không được trùng mật khẩu hiện tại.";
    }
    if (!confirmPassword.trim()) {
      nextErrors.confirmPassword = "Vui lòng xác nhận mật khẩu mới.";
    } else if (newPassword && confirmPassword !== newPassword) {
      nextErrors.confirmPassword = "Mật khẩu xác nhận không khớp.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload: ChangePasswordDto = {
      ...(method === "cms"
        ? { cmsUsername: cmsUsername.trim(), cmsPassword }
        : { currentPassword }),
      newPassword,
      confirmPassword,
    };

    setIsSaving(true);
    try {
      if (onPasswordSubmit) {
        await onPasswordSubmit(payload);
      } else {
        await userApi.changePassword(userId, payload);
        showToast("success", "Đã đổi mật khẩu thành công.");
      }
      // Clear all inputs on success (fixes legacy leftover input state)
      setCmsUsername("");
      setCmsPassword("");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setErrors({});
    } catch (err) {
      const msg = getErrorMessage(err, "Không thể thay đổi mật khẩu.");
      setServerError(msg);
      showToast("error", msg);
    } finally {
      setIsSaving(false);
    }
  };

  const formContent = (
    <form
      onSubmit={handleSubmit}
      className={
        bare
          ? "ds-password-form flex flex-col gap-5"
          : "ds-password-form mx-auto flex max-w-xl flex-col gap-5"
      }
    >
      <div className="flex items-start gap-3 border-b border-border pb-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-subtle text-blue-vivid">
          <Lock className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h3 className="text-lg font-bold leading-snug tracking-tight text-primary">
            {isAdmin ? "Đặt lại mật khẩu nhân viên" : "Đổi mật khẩu tài khoản"}
          </h3>
          <p className="mt-0.5 text-xs leading-relaxed text-secondary">
            {isAdmin
              ? "Cấp mật khẩu mới trực tiếp cho tài khoản nhân viên với quyền Quản trị viên."
              : "Xác thực tài khoản bằng mật khẩu KPI hiện tại hoặc tài khoản CMS trước khi đặt mật khẩu mới."}
          </p>
        </div>
      </div>

        {serverError ? <InlineErrorBanner title="Đổi mật khẩu thất bại" message={serverError} /> : null}

        <AppForm>
          {!isAdmin ? (
            <div className="flex flex-col gap-2.5">
              <div
                id="password-auth-method-heading"
                className="text-[15px] font-bold leading-snug text-primary"
              >
                Phương thức xác thực
              </div>
              <div
                role="radiogroup"
                aria-labelledby="password-auth-method-heading"
                className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
              >
                {[
                  {
                    value: "kpi" as const,
                    label: "Mật khẩu KPI hiện tại",
                    description: "Dùng mật khẩu đang đăng nhập trên hệ thống KPI",
                  },
                  {
                    value: "cms" as const,
                    label: "Tài khoản CMS",
                    description: "Dùng tài khoản cổng CMS Tập đoàn",
                  },
                ].map((opt) => {
                  const selected = method === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={isSaving}
                      onClick={() => handleMethodChange(opt.value)}
                      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-left transition-colors disabled:opacity-60 ${
                        selected
                          ? "border-blue-ring bg-blue-subtle/50"
                          : "border-border bg-surface hover:border-border-emphasized hover:bg-muted/40"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-[1.5px] ${
                          selected
                            ? "border-accent bg-accent"
                            : "border-border-emphasized bg-surface"
                        }`}
                      >
                        {selected ? (
                          <span className="h-1.5 w-1.5 rounded-full bg-surface" />
                        ) : null}
                      </span>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span
                          className={`text-[13.5px] font-semibold leading-snug ${
                            selected ? "text-accent" : "text-primary"
                          }`}
                        >
                          {opt.label}
                        </span>
                        <span className="text-xs leading-snug text-secondary">
                          {opt.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {!isAdmin && method === "cms" ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <AppTextInput
                label="Tên người dùng CMS"
                placeholder="Nhập tên đăng nhập CMS"
                value={cmsUsername}
                onChange={(val) => {
                  setCmsUsername(val);
                  setErrors((e) => ({ ...e, cmsUsername: "" }));
                }}
                autoComplete="username"
                isRequired
                isDisabled={isSaving}
                error={errors.cmsUsername}
              />
              <AppPasswordInput
                label="Mật khẩu CMS"
                placeholder="Nhập mật khẩu CMS"
                value={cmsPassword}
                onChange={(val) => {
                  setCmsPassword(val);
                  setErrors((e) => ({ ...e, cmsPassword: "" }));
                }}
                autoComplete="current-password"
                isRequired
                isDisabled={isSaving}
                error={errors.cmsPassword}
              />
            </div>
          ) : null}

          {!isAdmin && method === "kpi" ? (
            <AppPasswordInput
              label="Mật khẩu KPI hiện tại"
              placeholder="Nhập mật khẩu KPI hiện tại"
              value={currentPassword}
              onChange={(val) => {
                setCurrentPassword(val);
                setErrors((e) => ({ ...e, currentPassword: "" }));
              }}
              autoComplete="current-password"
              isRequired
              isDisabled={isSaving}
              error={errors.currentPassword}
            />
          ) : null}

          <AppPasswordInput
            label="Mật khẩu mới"
            placeholder="Nhập mật khẩu mới"
            value={newPassword}
            onChange={(val) => {
              setNewPassword(val);
              setErrors((e) => ({ ...e, newPassword: "" }));
            }}
            autoComplete="new-password"
            isRequired
            isDisabled={isSaving}
            error={errors.newPassword}
          />

          {newPassword ? (
            <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-muted/40 p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-secondary">Độ mạnh mật khẩu</span>
                <span className={`font-semibold ${strengthTextClass}`}>{strengthLabel}</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
                {[1, 2, 3, 4].map((step) => (
                  <span
                    key={step}
                    className={`h-1.5 rounded-full ${
                      strengthScore >= step ? strengthBarClass : "bg-border"
                    }`}
                  />
                ))}
              </div>
              <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {strengthChecks.map((rule) => (
                  <li
                    key={rule.label}
                    className={`flex items-center gap-1.5 text-xs ${
                      rule.passed ? "font-medium text-success" : "text-secondary"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    {rule.label}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <AppPasswordInput
            label="Xác nhận mật khẩu mới"
            placeholder="Nhập lại mật khẩu mới"
            value={confirmPassword}
            onChange={(val) => {
              setConfirmPassword(val);
              setErrors((e) => ({ ...e, confirmPassword: "" }));
            }}
            autoComplete="new-password"
            isRequired
            isDisabled={isSaving}
            error={errors.confirmPassword}
          />
        </AppForm>

      <div className="flex justify-end border-t border-border pt-4">
        <AppButton
          type="submit"
          size="sm"
          label={isAdmin ? "Đặt lại mật khẩu" : "Cập nhật mật khẩu"}
          variant="primary"
          icon={<ShieldCheck className="h-4 w-4" />}
          isLoading={isSaving}
          isDisabled={isSaving}
        />
      </div>
    </form>
  );

  return bare ? formContent : <Card padding={5} elevation="low">{formContent}</Card>;
}
