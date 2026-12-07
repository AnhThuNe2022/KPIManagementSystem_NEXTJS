import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { isPositiveIntId, parsePositiveIntId, proxyApiRequest } from "@/server/api/proxy";

const MAX_COMPANY_FILTER_IDS = 200;

export function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsedType = parsePositiveIntId(searchParams.get("typeID"), "Invalid typeID");
  if (!parsedType.ok) return parsedType.response;

  const rawCompanyIds = searchParams
    .getAll("companyIds")
    .map((raw) => raw.trim())
    .filter(Boolean);

  if (rawCompanyIds.length > MAX_COMPANY_FILTER_IDS) {
    return NextResponse.json({ message: "Too many companyIds" }, { status: 400 });
  }

  for (const id of rawCompanyIds) {
    if (!isPositiveIntId(id)) {
      return NextResponse.json({ message: "Invalid companyIds item" }, { status: 400 });
    }
  }

  const query = new URLSearchParams();
  query.set("typeID", parsedType.id);
  for (const id of rawCompanyIds) {
    query.append("companyIds", id);
  }

  return proxyApiRequest(
    request,
    `${BACKEND_PATHS.kpiTopEmployeeScore}?${query.toString()}`,
    { method: "GET" },
  );
}
