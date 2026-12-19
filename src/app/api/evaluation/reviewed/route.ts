import { NextResponse } from "next/server";
import { BACKEND_PATHS, mapReviewedRolePage } from "@/server/adapters/backendContracts";
import { isPositiveIntId, proxyApiRequest, withNoStoreHeaders } from "@/server/api/proxy";

const ALLOWED_SORT_BY = new Set([
  "date_desc",
  "date_asc",
  "employee_asc",
  "employee_desc",
]);

const INT_ID_KEYS = new Set(["departmentId", "typeId", "periodId"]);
const FORWARD_KEYS = [
  "keyword",
  "departmentId",
  "typeId",
  "periodId",
  "status",
  "from",
  "to",
  "sortBy",
] as const;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const rolePage = mapReviewedRolePage(params.get("rolePage"));
  if (!rolePage || (rolePage !== "HR" && rolePage !== "ManagerMid")) {
    return withNoStoreHeaders(
      NextResponse.json({ message: "Invalid rolePage" }, { status: 400 }),
    );
  }

  const query = new URLSearchParams({ rolePage });

  const rawPage = params.get("page")?.trim();
  if (rawPage) {
    const page = Number(rawPage);
    if (!Number.isSafeInteger(page) || page < 1) {
      return withNoStoreHeaders(
        NextResponse.json({ message: "Invalid pagination" }, { status: 400 }),
      );
    }
    query.set("page", String(page));
  }

  const rawPageSize = params.get("pageSize")?.trim();
  if (rawPageSize) {
    const pageSize = Number(rawPageSize);
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
      return withNoStoreHeaders(
        NextResponse.json({ message: "Invalid pagination" }, { status: 400 }),
      );
    }
    query.set("pageSize", String(pageSize));
  }

  for (const key of FORWARD_KEYS) {
    const value = params.get(key)?.trim();
    if (!value) continue;
    if (value.length > 200) {
      return withNoStoreHeaders(
        NextResponse.json({ message: "Filter value is too long" }, { status: 400 }),
      );
    }
    if (INT_ID_KEYS.has(key) && !isPositiveIntId(value)) {
      return withNoStoreHeaders(
        NextResponse.json({ message: `Invalid ${key}` }, { status: 400 }),
      );
    }
    if (key === "sortBy" && !ALLOWED_SORT_BY.has(value)) {
      return withNoStoreHeaders(
        NextResponse.json({ message: "Invalid sortBy" }, { status: 400 }),
      );
    }
    query.set(key, value);
  }

  const companyId = (params.get("companyId") ?? params.get("CompanyId"))?.trim();
  if (companyId) {
    if (!isPositiveIntId(companyId)) {
      return withNoStoreHeaders(
        NextResponse.json({ message: "Invalid companyId" }, { status: 400 }),
      );
    }
    // Legacy .NET endpoint expects PascalCase CompanyId for ManagerMid
    query.set(rolePage === "ManagerMid" ? "CompanyId" : "companyId", companyId);
  }

  return proxyApiRequest(request, `${BACKEND_PATHS.evaluationReviewed}?${query.toString()}`, {
    method: "GET",
  });
}
