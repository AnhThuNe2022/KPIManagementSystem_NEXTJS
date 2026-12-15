import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { appConfig } from "@/config/app";
import { apiClient, type ApiClientOptions } from "./client";
import { ApiError, getApiErrorStatus } from "./errors";
import {
  buildAllowedQuery,
  isPositiveIntId,
  isSameOriginMutation,
  parsePositiveIntId,
} from "./requestGuards";

export { buildAllowedQuery, isPositiveIntId, isSameOriginMutation, parsePositiveIntId };

export const DEFAULT_MAX_JSON_BYTES = 2 * 1024 * 1024; // 2 MiB
export const EXPORT_MAX_JSON_BYTES = 5 * 1024 * 1024; // 5 MiB
export const IMPORT_MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MiB

export class PayloadTooLargeError extends Error {
  /** Tạo lỗi riêng để phân biệt request có JSON vượt quá giới hạn kích thước. */
  constructor() {
    super("PAYLOAD_TOO_LARGE");
    this.name = "PayloadTooLargeError";
  }
}

/** Kiểm tra origin của request và, nếu cần, xác nhận người dùng có auth cookie. */
export async function assertProtectedMutation(
  request: Request,
  options: { skipAuth?: boolean; methodOverride?: string } = {},
): Promise<NextResponse | null> {
  if (!isSameOriginMutation(request, options.methodOverride)) {
    return NextResponse.json({ message: "Invalid origin" }, { status: 403 });
  }

  if (!options.skipAuth) {
    const cookieStore = await cookies();
    const token = cookieStore.get(appConfig.authCookieName)?.value?.trim();
    if (!token) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
  }

  return null;
}

const UNSAFE_SERVER_ERROR_RE =
  /SqlTransaction|SqlException|SqlClient|Npgsql|PostgreSQL|MySql|OracleException|DbUpdateException|EntityFramework|no longer usable|InternalServerError|Internal\s+Server\s+Error|Object reference not set|NullReferenceException|InvalidOperationException|ArgumentException|FormatException|KeyNotFoundException|UnauthorizedAccessException|Timeout expired|Sequence contains no elements|ECONNREFUSED|StackTrace|\bat\s+[A-Z][\w.]+\.|\.cs:line\s+\d+|<!doctype|<html|<body|<title>|System\.[A-Z]|Microsoft\.[A-Z]/i;

/** Lọc thông báo lỗi từ backend, chỉ trả lại nội dung ngắn và an toàn cho người dùng. */
function extractSafeBusinessError(rawBody: string, contentType: string): string | null {
  const trimmed = rawBody.trim();
  if (!trimmed || trimmed.startsWith("<")) return null;

  let candidate: string | null = null;
  if (contentType.includes("json") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        for (const key of ["message", "Message", "detail", "error", "Error", "title"]) {
          const val = parsed[key];
          if (typeof val === "string" && val.trim()) {
            candidate = val.trim();
            break;
          }
        }
      }
    } catch {
      // ignore malformed JSON
    }
  } else if (trimmed.length <= 260 && !trimmed.includes("\n")) {
    candidate = trimmed;
  }

  if (!candidate || candidate.length > 300 || UNSAFE_SERVER_ERROR_RE.test(candidate)) {
    return null;
  }
  return candidate;
}

const SAFE_ERROR_CODE_RE = /^[A-Z][A-Z0-9_]{1,63}$/;

/** Trích xuất mã lỗi nghiệp vụ an toàn (dạng UPPER_SNAKE_CASE) từ phản hồi JSON của backend. */
function extractSafeErrorCode(rawBody: string, contentType: string): string | null {
  const trimmed = rawBody.trim();
  if (!trimmed || !(contentType.includes("json") || trimmed.startsWith("{"))) return null;

  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;

    const candidates: Array<Record<string, unknown>> = [parsed];
    if (parsed.error && typeof parsed.error === "object" && !Array.isArray(parsed.error)) {
      candidates.push(parsed.error as Record<string, unknown>);
    }

    for (const obj of candidates) {
      for (const key of ["errorCode", "ErrorCode", "errorcode", "code", "Code"]) {
        const val = obj[key];
        if (typeof val === "string") {
          const clean = val.trim();
          if (SAFE_ERROR_CODE_RE.test(clean)) return clean;
        }
      }
    }
  } catch {
    // ignore malformed JSON
  }
  return null;
}

/** Gọi API backend rồi chuyển kết quả hoặc lỗi thành NextResponse cho route hiện tại. */
export async function proxyApiRequest(
  request: Request,
  upstreamEndpoint: string,
  options: ApiClientOptions = {},
): Promise<NextResponse> {
  const effectiveMethod = (options.method ?? request.method).toUpperCase();
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ message: "Invalid origin" }, { status: 403 });
  }

  try {
    const requestHeaders = new Headers(options.headers);
    const accept = request.headers.get("accept");
    if (!requestHeaders.has("accept") && accept) {
      requestHeaders.set("Accept", accept);
    }

    const result = await apiClient<unknown>(upstreamEndpoint, {
      ...options,
      headers: requestHeaders,
      method: effectiveMethod,
      signal: options.signal ?? request.signal,
    });

    if (options.responseType === "response") {
      const upstream = result as Response;
      const headers = new Headers();
      const cd = upstream.headers.get("content-disposition");
      if (cd) headers.set("Content-Disposition", cd);
      headers.set("Cache-Control", "no-store");
      headers.set("X-Content-Type-Options", "nosniff");

      if (upstream.status === 204 || upstream.status === 205 || upstream.status === 304) {
        return new NextResponse(null, {
          status: upstream.status,
          headers,
        });
      }

      const ct = upstream.headers.get("content-type");
      const cl = upstream.headers.get("content-length");
      if (ct) headers.set("Content-Type", ct);
      if (cl) headers.set("Content-Length", cl);

      return new NextResponse(upstream.body, {
        status: upstream.status,
        headers,
      });
    }

    if (result === undefined) {
      return new NextResponse(null, { status: 204 });
    }

    return NextResponse.json(result ?? null, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status >= 500) {
        console.error("[proxyApiRequest] Upstream 5xx:", {
          endpoint: upstreamEndpoint,
          method: effectiveMethod,
          status: error.status,
          body: error.body.slice(0, 500),
        });
        const safeMessage = extractSafeBusinessError(error.body, error.contentType);
        const safeErrorCode = extractSafeErrorCode(error.body, error.contentType);
        return NextResponse.json(
          {
            message:
              safeMessage ?? "Hệ thống máy chủ đang gặp sự cố. Vui lòng thử lại sau.",
            ...(safeErrorCode ? { errorCode: safeErrorCode } : {}),
          },
          { status: error.status },
        );
      }
      const isJson = error.contentType.includes("json");
      if (!error.body.trim()) {
        return NextResponse.json(
          { message: "Backend API request failed" },
          { status: error.status },
        );
      }
      return new NextResponse(error.body, {
        status: error.status,
        headers: {
          "Content-Type": isJson
            ? "application/json; charset=utf-8"
            : "text/plain; charset=utf-8",
        },
      });
    }

    const status = getApiErrorStatus(error);
    const message =
      status === 401
        ? "Unauthorized"
        : status === 502
          ? "Backend API URL is not configured"
          : "Backend API request failed";
    return NextResponse.json({ message }, { status });
  }
}

/** Đọc body dạng text, giới hạn kích thước trước khi parse thành JSON. */
export async function readJsonBody(
  request: Request,
  maxBytes = DEFAULT_MAX_JSON_BYTES,
): Promise<unknown> {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new PayloadTooLargeError();
  }
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > maxBytes) {
    throw new PayloadTooLargeError();
  }
  if (!raw.trim()) return undefined;
  return JSON.parse(raw);
}

export interface ProxyJsonOptions extends ApiClientOptions {
  defaultBody?: unknown;
  maxBytes?: number;
  omitEmptyBody?: boolean;
}

export type ParsedJsonResult =
  | { ok: true; body: unknown }
  | { ok: false; response: NextResponse };

/** Kiểm tra quyền ghi và parse JSON; trả body nếu hợp lệ hoặc response lỗi nếu không. */
export async function parseProtectedJsonBody(
  request: Request,
  options: { skipAuth?: boolean; maxBytes?: number; methodOverride?: string } = {},
): Promise<ParsedJsonResult> {
  const denied = await assertProtectedMutation(request, {
    skipAuth: options.skipAuth,
    methodOverride: options.methodOverride,
  });
  if (denied) return { ok: false, response: denied };

  try {
    const body = await readJsonBody(request, options.maxBytes ?? DEFAULT_MAX_JSON_BYTES);
    return { ok: true, body };
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return {
        ok: false,
        response: NextResponse.json({ message: "Request payload too large" }, { status: 413 }),
      };
    }
    return {
      ok: false,
      response: NextResponse.json({ message: "Invalid JSON body" }, { status: 400 }),
    };
  }
}

/** Parse JSON của request rồi gửi body đó qua proxy tới endpoint backend. */
export async function proxyJsonRequest(
  request: Request,
  upstreamEndpoint: string,
  options: ProxyJsonOptions = {},
): Promise<NextResponse> {
  const {
    defaultBody = {},
    maxBytes = DEFAULT_MAX_JSON_BYTES,
    omitEmptyBody = false,
    ...clientOptions
  } = options;

  const parsed = await parseProtectedJsonBody(request, {
    skipAuth: clientOptions.skipAuth,
    maxBytes,
  });
  if (!parsed.ok) return parsed.response;

  const serializedBody =
    omitEmptyBody && parsed.body === undefined
      ? undefined
      : JSON.stringify(parsed.body ?? defaultBody);

  return proxyApiRequest(request, upstreamEndpoint, {
    ...clientOptions,
    body: serializedBody,
  });
}

export interface ProxyFormDataOptions extends ApiClientOptions {
  maxBytes?: number;
}

/** Kiểm tra quyền ghi, giới hạn dung lượng rồi chuyển tiếp multipart/form-data tới backend. */
export async function proxyFormDataRequest(
  request: Request,
  upstreamEndpoint: string,
  options: ProxyFormDataOptions = {},
): Promise<NextResponse> {
  const { maxBytes = IMPORT_MAX_UPLOAD_BYTES, ...clientOptions } = options;

  const denied = await assertProtectedMutation(request, {
    skipAuth: clientOptions.skipAuth,
  });
  if (denied) return denied;

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    return NextResponse.json({ message: "Tệp tải lên vượt quá dung lượng cho phép." }, { status: 413 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ message: "Dữ liệu tệp tải lên không hợp lệ." }, { status: 400 });
  }

  let totalFileBytes = 0;
  for (const value of formData.values()) {
    if (value instanceof Blob) {
      totalFileBytes += value.size;
      if (totalFileBytes > maxBytes) {
        return NextResponse.json(
          { message: "Tệp tải lên vượt quá dung lượng cho phép." },
          { status: 413 },
        );
      }
    }
  }

  return proxyApiRequest(request, upstreamEndpoint, {
    ...clientOptions,
    method: clientOptions.method ?? "POST",
    body: formData,
  });
}