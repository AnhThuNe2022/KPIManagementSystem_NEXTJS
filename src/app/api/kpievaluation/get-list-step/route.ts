import { NextResponse } from "next/server";
import { BACKEND_PATHS, POSITIVE_INT_ID_RE } from "@/server/adapters/backendContracts";
import { proxyApiRequest } from "@/server/api/proxy";

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id")?.trim() ?? "";
  if (!POSITIVE_INT_ID_RE.test(id)) {
    return NextResponse.json({ message: "Invalid evaluation ID" }, { status: 400 });
  }
  return proxyApiRequest(
    request,
    `${BACKEND_PATHS.evaluationGetListStep}?id=${encodeURIComponent(id)}`,
    { method: "GET" },
  );
}
