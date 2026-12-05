import "server-only";
import { NextResponse } from "next/server";
import { apiClient, type ApiClientOptions } from "./client";
import { ApiError, getApiErrorStatus } from "./errors";

const UNSAFE_SERVER_ERROR_RE =
  /SqlTransaction|SqlException|SqlClient|Npgsql|PostgreSQL|MySql|OracleException|DbUpdateException|EntityFramework|no longer usable|InternalServerError|Internal\s+Server\s+Error|Object reference not set|NullReferenceException|InvalidOperationException|ArgumentException|FormatException|KeyNotFoundException|UnauthorizedAccessException|Timeout expired|Sequence contains no elements|ECONNREFUSED|StackTrace|\bat\s+[A-Z][\w.]+\.|\.cs:line\s+\d+|<!doctype|<html|<body|<title>|System\.[A-Z]|Microsoft\.[A-Z]/i;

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

export function isSameOriginMutation(request: Request, effectiveMethod?: string): boolean {
  const method = (effectiveMethod ?? request.method).toUpperCase();
  if (method === "GET" || method === "HEAD") return true;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export async function proxyApiRequest(
  request: Request,
  upstreamEndpoint: string,
  options: ApiClientOptions = {},
): Promise<NextResponse> {
  const effectiveMethod = (options.method ?? request.method).toUpperCase();
  if (!isSameOriginMutation(request, effectiveMethod)) {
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
        return NextResponse.json(
          {
            message:
              safeMessage ?? "Hệ thống máy chủ đang gặp sự cố. Vui lòng thử lại sau.",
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

export async function readJsonBody(request: Request): Promise<unknown> {
  const raw = await request.text();
  if (!raw.trim()) return undefined;
  return JSON.parse(raw);
}
