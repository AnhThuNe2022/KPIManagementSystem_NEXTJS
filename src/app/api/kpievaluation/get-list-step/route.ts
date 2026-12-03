import { NextResponse } from "next/server";
import { proxyApiRequest } from "@/lib/api/proxy";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (!id || !/^[1-9]\d*$/.test(id)) {
    return NextResponse.json({ message: "Invalid evaluation ID" }, { status: 400 });
  }
  return proxyApiRequest(request, `/KPIEvaluation/get-list-step?id=${encodeURIComponent(id)}`);
}
