import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { getBackendBaseUrl } from "@/server/api/client";
import { isJwtUnexpired, setAuthCookies } from "@/server/api/cookies";
import {
  AUTH_MAX_JSON_BYTES,
  extractSafeBusinessError,
  parseProtectedJsonBody,
  withNoStoreHeaders,
} from "@/server/api/proxy";

interface LoginUpstreamResponse {
  token?: string;
  userId?: string;
  roles?: string[];
  message?: string;
}

export async function POST(request: Request) {
  const parsed = await parseProtectedJsonBody(request, {
    skipAuth: true,
    maxBytes: AUTH_MAX_JSON_BYTES,
    methodOverride: "POST",
  });
  if (!parsed.ok) return parsed.response;

  const body = (parsed.body ?? {}) as { username?: unknown; password?: unknown };
  const username = typeof body?.username === "string" ? body.username.trim().slice(0, 128) : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!username || !password) {
    return withNoStoreHeaders(
      NextResponse.json(
        { message: "Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu." },
        { status: 400 },
      ),
    );
  }

  let baseUrl: string;
  try {
    baseUrl = getBackendBaseUrl();
  } catch {
    return withNoStoreHeaders(
      NextResponse.json(
        { message: "Hệ thống đăng nhập đang tạm thời gián đoạn. Vui lòng thử lại sau." },
        { status: 503 },
      ),
    );
  }

  try {
    const upstream = await fetch(`${baseUrl}${BACKEND_PATHS.authLogin}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emailOrUserName: username, password }),
      cache: "no-store",
      signal: request.signal,
    });

    if (upstream.status >= 500) {
      return withNoStoreHeaders(
        NextResponse.json(
          { message: "Hệ thống đăng nhập đang tạm thời gián đoạn. Vui lòng thử lại sau." },
          { status: 502 },
        ),
      );
    }

    const contentType = upstream.headers.get("content-type") ?? "";
    const raw = await upstream.text();
    let data: LoginUpstreamResponse = {};
    if (raw.trim()) {
      try {
        data = JSON.parse(raw) as LoginUpstreamResponse;
      } catch {
        data = {};
      }
    }

    if (!upstream.ok) {
      const status =
        upstream.status === 400 || upstream.status === 401 || upstream.status === 429
          ? upstream.status
          : 401;
      const safeMessage = extractSafeBusinessError(raw, contentType);
      const fallbackMsg =
        status === 429
          ? "Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau."
          : "Tên đăng nhập hoặc mật khẩu không chính xác.";
      return withNoStoreHeaders(
        NextResponse.json({ message: safeMessage ?? fallbackMsg }, { status }),
      );
    }

    if (!data.token || !data.userId || !isJwtUnexpired(data.token)) {
      return withNoStoreHeaders(
        NextResponse.json(
          { message: "Hệ thống đăng nhập đang tạm thời gián đoạn. Vui lòng thử lại sau." },
          { status: 502 },
        ),
      );
    }

    const response = withNoStoreHeaders(NextResponse.json({ ok: true }, { status: 200 }));
    setAuthCookies(
      response,
      {
        token: data.token,
        userId: String(data.userId),
        roles: Array.isArray(data.roles) ? data.roles.map(String) : [],
        userName: username,
      },
      request,
    );
    return response;
  } catch {
    return withNoStoreHeaders(
      NextResponse.json({ message: "Không thể kết nối đến máy chủ đăng nhập." }, { status: 502 }),
    );
  }
}
