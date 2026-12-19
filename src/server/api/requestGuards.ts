import "server-only";
import { NextResponse } from "next/server";
import { PERMISSION_SEGMENT_RE, POSITIVE_INT_ID_RE } from "@/server/adapters/backendContracts";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const SAFE_HOST_RE = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$|^\[[0-9a-fA-F:]+\](?::\d{1,5})?$/;

export type ParsedIdResult =
  | { ok: true; id: string }
  | { ok: false; response: NextResponse };

export function isPositiveIntId(raw: string | null | undefined): boolean {
  const trimmed = raw?.trim() ?? "";
  return POSITIVE_INT_ID_RE.test(trimmed);
}

/** Kiểm tra ID là số nguyên dương (1, 2, 3...) để chặn giá trị rác hoặc bẻ path `..`. */
export function parsePositiveIntId(
  raw: string | null | undefined,
  message = "Invalid id",
): ParsedIdResult {
  const id = raw?.trim() ?? "";
  if (!POSITIVE_INT_ID_RE.test(id)) {
    return {
      ok: false,
      response: NextResponse.json(
        { message },
        { status: 400, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
      ),
    };
  }
  return { ok: true, id };
}

/** Kiểm tra mã định danh (userId, segment) an toàn, chặn `.`/`..` và ký tự bẻ path. */
export function parseSafeIdentifier(
  raw: string | null | undefined,
  message = "Invalid identifier",
  maxLength = 128,
): ParsedIdResult {
  const id = raw?.trim() ?? "";
  if (
    !id ||
    id.length > maxLength ||
    id === "." ||
    id === ".." ||
    !PERMISSION_SEGMENT_RE.test(id)
  ) {
    return {
      ok: false,
      response: NextResponse.json(
        { message },
        { status: 400, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
      ),
    };
  }
  return { ok: true, id };
}

export function isTrustProxyEnabled(): boolean {
  return process.env.TRUST_PROXY?.trim().toLowerCase() === "true";
}

function toOrigin(value: string): string | null {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.origin === "null" ? null : parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Trích xuất danh sách origin hợp lệ của chính ứng dụng:
 * - Nếu đã khai báo `APP_ORIGIN`, chỉ chấp nhận đúng danh sách này (không ghép header do client gửi).
 * - Nếu chưa khai báo `APP_ORIGIN`, chỉ cho phép `request.url` và `Host` hợp lệ;
 *   chỉ tin `x-forwarded-proto` / `x-forwarded-host` khi bật tường minh `TRUST_PROXY=true`.
 */
function getAllowedOrigins(request: Request): Set<string> {
  const configuredOrigins = (process.env.APP_ORIGIN ?? "")
    .split(",")
    .map((v) => toOrigin(v.trim()))
    .filter((o): o is string => !!o);
  if (configuredOrigins.length > 0) {
    return new Set(configuredOrigins);
  }

  const candidates: string[] = [request.url];
  const trustProxy = isTrustProxyEnabled();

  let requestProto: string | null = null;
  try {
    const p = new URL(request.url).protocol.replace(/:$/, "").toLowerCase();
    if (p === "http" || p === "https") requestProto = p;
  } catch {
    // ignore malformed URL
  }

  const forwardedProto = trustProxy
    ? request.headers.get("x-forwarded-proto")?.split(",").at(-1)?.trim().toLowerCase()
    : undefined;
  const proto =
    forwardedProto === "http" || forwardedProto === "https"
      ? forwardedProto
      : (requestProto ?? "http");

  const hostHeaders: Array<string | null | undefined> = [request.headers.get("host")];
  if (trustProxy) {
    hostHeaders.push(request.headers.get("x-forwarded-host")?.split(",").at(-1));
  }
  for (const rawHost of hostHeaders) {
    const host = rawHost?.trim();
    if (host && SAFE_HOST_RE.test(host)) {
      candidates.push(`${proto}://${host}`);
    }
  }

  return new Set(
    candidates.map((v) => toOrigin(v.trim())).filter((o): o is string => !!o),
  );
}

export function buildAllowedQuery(
  request: Request,
  allowedKeys: readonly string[],
  maxLength = 500,
): string {
  const params = new URL(request.url).searchParams;
  const query = new URLSearchParams();

  for (const key of allowedKeys) {
    for (const raw of params.getAll(key)) {
      const value = raw.trim().slice(0, maxLength);
      if (value) query.append(key, value);
    }
  }

  const serialized = query.toString();
  return serialized ? `?${serialized}` : "";
}

export function isSameOriginMutation(request: Request, methodOverride?: string): boolean {
  if (SAFE_METHODS.has((methodOverride ?? request.method).toUpperCase())) return true;
  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site") return false;

  const source =
    request.headers.get("origin")?.trim() || request.headers.get("referer")?.trim();
  if (!source) return true;

  const origin = toOrigin(source);
  return !!origin && getAllowedOrigins(request).has(origin);
}
