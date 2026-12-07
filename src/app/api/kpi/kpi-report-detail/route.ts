import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { parseProtectedJsonBody, proxyApiRequest } from "@/server/api/proxy";

export async function POST(request: Request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId")?.trim() ?? "";
  if (!userId || userId.length > 128) {
    return NextResponse.json({ message: "Invalid userId" }, { status: 400 });
  }

  const parsed = await parseProtectedJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const { body } = parsed;

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ message: "Invalid request payload" }, { status: 400 });
  }

  const query = new URLSearchParams({ userId });
  return proxyApiRequest(request, `${BACKEND_PATHS.kpiReportDetail}?${query.toString()}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}
