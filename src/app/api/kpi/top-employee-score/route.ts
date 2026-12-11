import { NextResponse } from "next/server";
import { proxyApiRequest } from "@/lib/api/proxy";

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const typeID = searchParams.get("typeID")?.trim();
  if (!typeID) {
    return NextResponse.json({ message: "Missing typeID" }, { status: 400 });
  }

  const companyIds = searchParams
    .getAll("companyIds")
    .map((id) => id.trim())
    .filter(Boolean);

  const params = new URLSearchParams();
  params.set("typeID", typeID);
  for (const id of companyIds) {
    params.append("companyIds", id);
  }

  return proxyApiRequest(request, `/kpi/top-employee-score?${params.toString()}`);
}
