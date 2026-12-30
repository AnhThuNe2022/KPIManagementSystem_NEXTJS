import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { buildAllowedQuery, proxyApiRequest, withNoStoreHeaders } from "@/server/api/proxy";

const ALLOWED_QUERY_KEYS = [
  "Year",
  "Month",
  "CompanyId",
  "DepartmentId",
  "Keyword",
  "Page",
  "PageSize",
] as const;

const VALID_MONTH_RE = /^(?:[1-9]|1[0-2])$/;

export function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.has("Month")) {
    const rawMonth = searchParams.get("Month")?.trim() ?? "";
    if (!VALID_MONTH_RE.test(rawMonth)) {
      return withNoStoreHeaders(
        NextResponse.json(
          { message: "Tháng không hợp lệ (chỉ chấp nhận từ 1 đến 12)." },
          { status: 400 },
        ),
      );
    }
  }
  const query = buildAllowedQuery(request, ALLOWED_QUERY_KEYS);
  return proxyApiRequest(request, `${BACKEND_PATHS.b2SalaryEvaluation}${query}`, {
    method: "GET",
  });
}
