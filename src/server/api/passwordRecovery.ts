import "server-only";
import { NextResponse } from "next/server";
import { getBackendBaseUrl } from "@/server/api/client";
import {
  AUTH_MAX_JSON_BYTES,
  extractSafeBusinessError,
  extractSafeErrorCode,
  parseProtectedJsonBody,
  withNoStoreHeaders,
} from "@/server/api/proxy";

export async function forwardPasswordRecovery(
  request: Request,
  upstreamPath: string,
): Promise<NextResponse> {
  const parsed = await parseProtectedJsonBody(request, {
    skipAuth: true,
    maxBytes: AUTH_MAX_JSON_BYTES,
    methodOverride: "POST",
  });
  if (!parsed.ok) return parsed.response;
  const { body } = parsed;

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return withNoStoreHeaders(
      NextResponse.json({ message: "Dữ liệu yêu cầu không hợp lệ." }, { status: 400 }),
    );
  }

  let baseUrl: string;
  try {
    baseUrl = getBackendBaseUrl();
  } catch {
    return withNoStoreHeaders(
      NextResponse.json({ message: "Chưa cấu hình địa chỉ máy chủ API." }, { status: 502 }),
    );
  }

  try {
    const upstream = await fetch(`${baseUrl}${upstreamPath}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: request.signal,
    });

    if (upstream.status === 204) {
      return withNoStoreHeaders(NextResponse.json({ ok: true }, { status: 200 }));
    }

    const contentType = upstream.headers.get("content-type") ?? "";
    const text = await upstream.text();

    if (upstream.status >= 500) {
      const safeMessage = extractSafeBusinessError(text, contentType);
      const safeCode = extractSafeErrorCode(text, contentType);
      return withNoStoreHeaders(
        NextResponse.json(
          {
            message: safeMessage ?? "Hệ thống xác thực đang gặp sự cố. Vui lòng thử lại sau.",
            ...(safeCode ? { errorCode: safeCode } : {}),
          },
          { status: upstream.status },
        ),
      );
    }

    if (contentType.includes("application/json") && text.trim()) {
      try {
        const jsonData = JSON.parse(text) as unknown;
        if (!upstream.ok) {
          const safeMessage = extractSafeBusinessError(text, contentType);
          const safeCode = extractSafeErrorCode(text, contentType);
          return withNoStoreHeaders(
            NextResponse.json(
              {
                message: safeMessage ?? "Không thể xử lý yêu cầu. Vui lòng kiểm tra lại thông tin.",
                ...(safeCode ? { errorCode: safeCode } : {}),
              },
              { status: upstream.status },
            ),
          );
        }
        return withNoStoreHeaders(NextResponse.json(jsonData, { status: upstream.status }));
      } catch {
        // Fall through
      }
    }
    const safeText = extractSafeBusinessError(text, contentType);
    return withNoStoreHeaders(
      NextResponse.json(
        safeText ? { ok: upstream.ok, message: safeText } : { ok: upstream.ok },
        { status: upstream.status },
      ),
    );
  } catch {
    return withNoStoreHeaders(
      NextResponse.json({ message: "Không thể kết nối máy chủ xác thực." }, { status: 502 }),
    );
  }
}
