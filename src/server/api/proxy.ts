import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { appConfig } from "@/config/app";
import { apiClient, type ApiClientOptions } from "./client";
import { isJwtUnexpired } from "./cookies";
import { ApiError, getApiErrorStatus } from "./errors";
import {
  buildAllowedQuery,
  isPositiveIntId,
  isSameOriginMutation,
  parsePositiveIntId,
  parseSafeIdentifier,
} from "./requestGuards";

export {
  buildAllowedQuery,
  isPositiveIntId,
  isSameOriginMutation,
  parsePositiveIntId,
  parseSafeIdentifier,
};

export const DEFAULT_MAX_JSON_BYTES = 2 * 1024 * 1024; // 2 MiB
export const EXPORT_MAX_JSON_BYTES = 5 * 1024 * 1024; // 5 MiB
export const IMPORT_MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MiB
export const AUTH_MAX_JSON_BYTES = 16 * 1024; // 16 KiB

const ACTIVE_MIME_RE =
  /(?:text\/html|image\/svg\+xml|application\/xhtml\+xml|application\/xml|text\/xml)/i;

/** Gắn header chống cache và sniff MIME cho mọi phản hồi BFF. */
export function withNoStoreHeaders(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}

export class PayloadTooLargeError extends Error {
  /** Tạo lỗi riêng để phân biệt request có payload vượt quá giới hạn kích thước. */
  constructor() {
    super("PAYLOAD_TOO_LARGE");
    this.name = "PayloadTooLargeError";
  }
}

/** Kiểm tra origin của request và, nếu cần, xác nhận người dùng có auth cookie còn hạn. */
export async function assertProtectedMutation(
  request: Request,
  options: { skipAuth?: boolean; methodOverride?: string } = {},
): Promise<NextResponse | null> {
  if (!isSameOriginMutation(request, options.methodOverride)) {
    return withNoStoreHeaders(NextResponse.json({ message: "Invalid origin" }, { status: 403 }));
  }

  if (!options.skipAuth) {
    const cookieStore = await cookies();
    const token = cookieStore.get(appConfig.authCookieName)?.value?.trim();
    if (!token || !isJwtUnexpired(token)) {
      return withNoStoreHeaders(NextResponse.json({ message: "Unauthorized" }, { status: 401 }));
    }
  }

  return null;
}

export const UNSAFE_SERVER_ERROR_RE =
  /SqlTransaction|SqlException|SqlClient|Npgsql|PostgreSQL|MySql|OracleException|DbUpdateException|EntityFramework|no longer usable|InternalServerError|Internal\s+Server\s+Error|Object reference not set|NullReferenceException|InvalidOperationException|ArgumentException|FormatException|KeyNotFoundException|UnauthorizedAccessException|Timeout expired|Sequence contains no elements|ECONNREFUSED|StackTrace|\bat\s+[A-Z][\w.]+\.|\.cs:line\s+\d+|<!doctype|<html|<body|<title>|System\.[A-Z]|Microsoft\.[A-Z]/i;

/** Lọc thông báo lỗi từ backend, chỉ trả lại nội dung ngắn và an toàn cho người dùng. */
export function extractSafeBusinessError(rawBody: string, contentType: string): string | null {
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
export function extractSafeErrorCode(rawBody: string, contentType: string): string | null {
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

/** Chuẩn hóa ApiError từ backend thành NextResponse an toàn (chặn lộ stack trace/HTML). */
export function buildSafeUpstreamErrorResponse(
  error: ApiError,
  fallback5xx = "Hệ thống máy chủ đang gặp sự cố. Vui lòng thử lại sau.",
  fallback4xx = "Yêu cầu không hợp lệ hoặc không thể xử lý.",
): NextResponse {
  if (error.status >= 500) {
    const safeMessage = extractSafeBusinessError(error.body, error.contentType);
    const safeErrorCode = extractSafeErrorCode(error.body, error.contentType);
    return withNoStoreHeaders(
      NextResponse.json(
        {
          message: safeMessage ?? fallback5xx,
          ...(safeErrorCode ? { errorCode: safeErrorCode } : {}),
        },
        { status: error.status },
      ),
    );
  }

  const trimmed = error.body.trim();
  if (!trimmed) {
    return withNoStoreHeaders(
      NextResponse.json({ message: fallback4xx }, { status: error.status }),
    );
  }

  if (UNSAFE_SERVER_ERROR_RE.test(trimmed)) {
    const safeMessage = extractSafeBusinessError(error.body, error.contentType);
    const safeErrorCode = extractSafeErrorCode(error.body, error.contentType);
    return withNoStoreHeaders(
      NextResponse.json(
        {
          message: safeMessage ?? fallback4xx,
          ...(safeErrorCode ? { errorCode: safeErrorCode } : {}),
        },
        { status: error.status },
      ),
    );
  }

  const isJson = error.contentType.includes("json");
  return withNoStoreHeaders(
    new NextResponse(error.body, {
      status: error.status,
      headers: {
        "Content-Type": isJson
          ? "application/json; charset=utf-8"
          : "text/plain; charset=utf-8",
      },
    }),
  );
}

/** Đọc stream request theo từng chunk và dừng ngay khi vượt ngưỡng `maxBytes`. */
async function readRequestBytesWithLimit(request: Request, maxBytes: number): Promise<Uint8Array> {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new PayloadTooLargeError();
  }
  if (!request.body) {
    return new Uint8Array(0);
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        throw new PayloadTooLargeError();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

/** Gọi API backend rồi chuyển kết quả hoặc lỗi thành NextResponse cho route hiện tại. */
export async function proxyApiRequest(
  request: Request,
  upstreamEndpoint: string,
  options: ApiClientOptions = {},
): Promise<NextResponse> {
  const effectiveMethod = (options.method ?? request.method).toUpperCase();
  if (!isSameOriginMutation(request, effectiveMethod)) {
    return withNoStoreHeaders(NextResponse.json({ message: "Invalid origin" }, { status: 403 }));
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
      if (ct) {
        headers.set("Content-Type", ct);
        if (ACTIVE_MIME_RE.test(ct) && !cd?.toLowerCase().includes("attachment")) {
          headers.set("Content-Disposition", "attachment");
        }
      }
      if (cl) headers.set("Content-Length", cl);

      return new NextResponse(upstream.body, {
        status: upstream.status,
        headers,
      });
    }

    if (result === undefined) {
      return withNoStoreHeaders(new NextResponse(null, { status: 204 }));
    }

    return withNoStoreHeaders(NextResponse.json(result ?? null, { status: 200 }));
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status >= 500) {
        console.error("[proxyApiRequest] Upstream 5xx:", {
          endpoint: upstreamEndpoint,
          method: effectiveMethod,
          status: error.status,
          body: error.body.slice(0, 500),
        });
      }
      return buildSafeUpstreamErrorResponse(error);
    }

    const status = getApiErrorStatus(error);
    const message =
      status === 401
        ? "Unauthorized"
        : status === 502
          ? "Backend API URL is not configured"
          : "Backend API request failed";
    return withNoStoreHeaders(NextResponse.json({ message }, { status }));
  }
}

/** Đọc body dạng stream có giới hạn kích thước trước khi parse thành JSON. */
export async function readJsonBody(
  request: Request,
  maxBytes = DEFAULT_MAX_JSON_BYTES,
): Promise<unknown> {
  const bytes = await readRequestBytesWithLimit(request, maxBytes);
  const raw = Buffer.from(bytes).toString("utf8");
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
        response: withNoStoreHeaders(
          NextResponse.json({ message: "Request payload too large" }, { status: 413 }),
        ),
      };
    }
    return {
      ok: false,
      response: withNoStoreHeaders(
        NextResponse.json({ message: "Invalid JSON body" }, { status: 400 }),
      ),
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
    methodOverride: clientOptions.method,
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
  allowedExtensions?: readonly string[];
  maxFiles?: number;
}

/** Kiểm tra quyền ghi, giới hạn stream byte & định dạng tệp rồi chuyển tiếp multipart/form-data. */
export async function proxyFormDataRequest(
  request: Request,
  upstreamEndpoint: string,
  options: ProxyFormDataOptions = {},
): Promise<NextResponse> {
  const {
    maxBytes = IMPORT_MAX_UPLOAD_BYTES,
    allowedExtensions,
    maxFiles = 5,
    ...clientOptions
  } = options;
  const effectiveMethod = clientOptions.method ?? "POST";

  const denied = await assertProtectedMutation(request, {
    skipAuth: clientOptions.skipAuth,
    methodOverride: effectiveMethod,
  });
  if (denied) return denied;

  let rawBytes: Uint8Array;
  try {
    rawBytes = await readRequestBytesWithLimit(request, maxBytes);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return withNoStoreHeaders(
        NextResponse.json(
          { message: "Tệp tải lên vượt quá dung lượng cho phép." },
          { status: 413 },
        ),
      );
    }
    return withNoStoreHeaders(
      NextResponse.json({ message: "Dữ liệu tệp tải lên không hợp lệ." }, { status: 400 }),
    );
  }

  let formData: FormData;
  try {
    const contentType = request.headers.get("content-type") ?? "";
    const parsedResponse = new Response(Buffer.from(rawBytes), {
      headers: contentType ? { "Content-Type": contentType } : undefined,
    });
    formData = await parsedResponse.formData();
  } catch {
    return withNoStoreHeaders(
      NextResponse.json({ message: "Dữ liệu tệp tải lên không hợp lệ." }, { status: 400 }),
    );
  }

  let totalBytes = 0;
  let fileCount = 0;
  const extSet = allowedExtensions?.length
    ? new Set(allowedExtensions.map((ext) => ext.toLowerCase()))
    : null;

  for (const value of formData.values()) {
    if (value instanceof Blob) {
      fileCount += 1;
      totalBytes += value.size;
      if (fileCount > maxFiles) {
        return withNoStoreHeaders(
          NextResponse.json({ message: "Số lượng tệp tải lên vượt quá giới hạn." }, { status: 400 }),
        );
      }
      if (extSet && "name" in value && typeof value.name === "string") {
        const dotIdx = value.name.lastIndexOf(".");
        const ext = dotIdx >= 0 ? value.name.slice(dotIdx).toLowerCase() : "";
        if (!ext || !extSet.has(ext)) {
          return withNoStoreHeaders(
            NextResponse.json(
              { message: "Định dạng tệp tải lên không được hỗ trợ." },
              { status: 400 },
            ),
          );
        }
      }
    } else {
      totalBytes += Buffer.byteLength(String(value), "utf8");
    }

    if (totalBytes > maxBytes) {
      return withNoStoreHeaders(
        NextResponse.json(
          { message: "Tệp tải lên vượt quá dung lượng cho phép." },
          { status: 413 },
        ),
      );
    }
  }

  return proxyApiRequest(request, upstreamEndpoint, {
    ...clientOptions,
    method: effectiveMethod,
    body: formData,
  });
}