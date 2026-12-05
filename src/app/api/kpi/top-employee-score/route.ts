import { NextResponse } from "next/server";
import { BACKEND_PATHS, POSITIVE_INT_ID_RE } from "@/server/adapters/backendContracts";
import { proxyApiRequest } from "@/server/api/proxy";

const MAX_COMPANY_FILTER_IDS = 200;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const typeID = searchParams.get("typeID")?.trim() ?? "";
  if (!POSITIVE_INT_ID_RE.test(typeID)) {
    return NextResponse.json({ message: "Invalid typeID" }, { status: 400 });
  }

  const rawCompanyIds = searchParams
    .getAll("companyIds")
    .map((raw) => raw.trim())
    .filter(Boolean);

  if (rawCompanyIds.length > MAX_COMPANY_FILTER_IDS) {
    return NextResponse.json({ message: "Too many companyIds" }, { status: 400 });
  }

  for (const id of rawCompanyIds) {
    if (!POSITIVE_INT_ID_RE.test(id)) {
      return NextResponse.json({ message: "Invalid companyIds item" }, { status: 400 });
    }
  }

  const query = new URLSearchParams();
  query.set("typeID", typeID);
  for (const id of rawCompanyIds) {
    query.append("companyIds", id);
  }

  return proxyApiRequest(
    request,
    `${BACKEND_PATHS.kpiTopEmployeeScore}?${query.toString()}`,
    { method: "GET" },
  );
}
