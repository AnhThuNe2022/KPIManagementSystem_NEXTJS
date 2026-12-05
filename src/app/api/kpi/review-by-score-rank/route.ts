import { NextResponse } from "next/server";
import { BACKEND_PATHS, POSITIVE_INT_ID_RE } from "@/server/adapters/backendContracts";
import { proxyApiRequest } from "@/server/api/proxy";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const typeID = searchParams.get("typeID")?.trim() ?? "";
  if (!POSITIVE_INT_ID_RE.test(typeID)) {
    return NextResponse.json({ message: "Invalid typeID" }, { status: 400 });
  }
  return proxyApiRequest(
    request,
    `${BACKEND_PATHS.kpiReviewByScoreRank}?typeID=${encodeURIComponent(typeID)}`,
    { method: "GET" },
  );
}
