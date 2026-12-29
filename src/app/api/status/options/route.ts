import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { proxyApiRequest } from "@/server/api/proxy";
import { buildAllowedQuery } from "@/server/api/requestGuards";

const ALLOWED_QUERY_KEYS = ["mode"] as const;
const VALID_MODE_RE = /^[0-4]$/;

export function GET(request: Request) {
  const rawMode = new URL(request.url).searchParams.get("mode")?.trim();
  if (rawMode !== undefined && rawMode !== "" && !VALID_MODE_RE.test(rawMode)) {
    return NextResponse.json(
      { message: "Chế độ lấy danh sách trạng thái không hợp lệ." },
      {
        status: 400,
        headers: {
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  }
  const query = buildAllowedQuery(request, ALLOWED_QUERY_KEYS);
  return proxyApiRequest(request, `${BACKEND_PATHS.statusOptions}${query}`, { method: "GET" });
}
