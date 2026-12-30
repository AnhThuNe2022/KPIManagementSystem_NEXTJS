import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { proxyApiRequest, withNoStoreHeaders } from "@/server/api/proxy";
import { buildAllowedQuery } from "@/server/api/requestGuards";

const ALLOWED_QUERY_KEYS = ["mode"] as const;
const VALID_MODE_RE = /^[0-4]$/;

export function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.has("mode")) {
    const rawMode = searchParams.get("mode")?.trim() ?? "";
    if (!VALID_MODE_RE.test(rawMode)) {
      return withNoStoreHeaders(
        NextResponse.json(
          { message: "Chế độ lấy danh sách trạng thái không hợp lệ." },
          { status: 400 },
        ),
      );
    }
  }
  const query = buildAllowedQuery(request, ALLOWED_QUERY_KEYS);
  return proxyApiRequest(request, `${BACKEND_PATHS.statusOptions}${query}`, { method: "GET" });
}
