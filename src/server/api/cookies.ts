import type { NextResponse } from "next/server";
import { appConfig } from "@/config/app";

export interface JwtPayload {
  sub?: string;
  userId?: string;
  roles?: string[];
  exp?: number;
  [key: string]: unknown;
}

export function decodeJwtPayload(token: string | null | undefined): JwtPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const json =
      typeof Buffer !== "undefined"
        ? Buffer.from(padded, "base64").toString("utf8")
        : atob(padded);
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === "object" ? (parsed as JwtPayload) : null;
  } catch {
    return null;
  }
}

export function isJwtUnexpired(token: string | null | undefined, nowSeconds = Math.floor(Date.now() / 1000)): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload) return false;
  if (typeof payload.exp !== "number") return false;
  return payload.exp > nowSeconds;
}

/**
 * Xác định cờ `Secure` cho auth cookie theo cấu hình rõ ràng:
 * - Ưu tiên `AUTH_COOKIE_SECURE` ("true" / "false") để chủ động hỗ trợ bản build HTTP LAN nội bộ.
 * - Khi bật tường minh `TRUST_PROXY=true`, mới đọc `x-forwarded-proto` từ proxy tin cậy.
 * - Mặc định an toàn: `process.env.NODE_ENV === "production"` (không tự hạ cờ qua header chưa tin cậy).
 */
export function shouldUseSecureCookie(request?: Request): boolean {
  const override = process.env.AUTH_COOKIE_SECURE?.trim().toLowerCase();
  if (override === "true") return true;
  if (override === "false") return false;

  const trustProxy = process.env.TRUST_PROXY?.trim().toLowerCase() === "true";
  if (trustProxy && request) {
    const forwardedProto = request.headers
      .get("x-forwarded-proto")
      ?.split(",")
      .at(-1)
      ?.trim()
      .toLowerCase();
    if (forwardedProto === "https" || forwardedProto === "http") {
      return forwardedProto === "https";
    }
  }

  return process.env.NODE_ENV === "production";
}

export function setAuthCookies(
  response: NextResponse,
  params: { token: string; userId: string; roles: string[]; userName: string },
  request?: Request,
): void {
  const secure = shouldUseSecureCookie(request);
  const base = {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: appConfig.cookieMaxAgeSeconds,
  };
  response.cookies.set(appConfig.authCookieName, params.token, base);
  response.cookies.set(appConfig.userIdCookieName, params.userId, base);
  response.cookies.set(appConfig.rolesCookieName, JSON.stringify(params.roles ?? []), base);
  response.cookies.set(appConfig.userNameCookieName, params.userName, base);
}

export function clearAllAuthCookies(response: NextResponse, request?: Request): void {
  const secure = shouldUseSecureCookie(request);
  const expired = {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 0,
  };
  response.cookies.set(appConfig.authCookieName, "", expired);
  response.cookies.set(appConfig.userIdCookieName, "", expired);
  response.cookies.set(appConfig.rolesCookieName, "", expired);
  response.cookies.set(appConfig.userNameCookieName, "", expired);
}
