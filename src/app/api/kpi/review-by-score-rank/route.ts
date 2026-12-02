import { NextResponse } from "next/server";
import { proxyApiRequest } from "@/lib/api/proxy";

export async function GET(request: Request) {
  const typeID = new URL(request.url).searchParams.get("typeID")?.trim();
  if (!typeID) {
    return NextResponse.json({ message: "Missing typeID" }, { status: 400 });
  }

  return proxyApiRequest(
    request,
    `/kpi/review-by-score-rank?typeID=${encodeURIComponent(typeID)}`,
  );
}
