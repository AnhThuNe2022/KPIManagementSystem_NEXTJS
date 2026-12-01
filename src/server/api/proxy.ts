import "server-only";
import { NextResponse } from "next/server";
import { apiClient, type ApiClientOptions } from "./client";
import { ApiError, getApiErrorStatus } from "./errors";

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
    const result = await apiClient<unknown>(upstreamEndpoint, {
      ...options,
      method: effectiveMethod,
      signal: options.signal ?? request.signal,
    });

    if (options.responseType === "response") {
      const upstream = result as Response;
      const headers = new Headers();
      const ct = upstream.headers.get("content-type");
      const cd = upstream.headers.get("content-disposition");
      const cl = upstream.headers.get("content-length");
      if (ct) headers.set("Content-Type", ct);
      if (cd) headers.set("Content-Disposition", cd);
      if (cl) headers.set("Content-Length", cl);
      headers.set("Cache-Control", "no-store");

      if (upstream.status === 204 || upstream.status === 205 || upstream.status === 304) {
        return new NextResponse(null, {
          status: upstream.status,
          headers,
        });
      }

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
        return NextResponse.json(
          { message: "Hệ thống máy chủ đang gặp sự cố. Vui lòng thử lại sau." },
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
