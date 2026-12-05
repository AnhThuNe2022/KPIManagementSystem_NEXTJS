import { NextResponse } from "next/server";
import { BACKEND_PATHS, POSITIVE_INT_ID_RE } from "@/server/adapters/backendContracts";
import { proxyApiRequest } from "@/server/api/proxy";

export async function GET(
  request: Request,
  context: { params: Promise<{ typeid: string }> },
) {
  const { typeid } = await context.params;
  const trimmed = typeid?.trim() ?? "";
  if (!trimmed || !POSITIVE_INT_ID_RE.test(trimmed)) {
    return NextResponse.json({ message: "Invalid evaluation type id" }, { status: 400 });
  }

  return proxyApiRequest(request, BACKEND_PATHS.periodGetSupport(trimmed), {
    method: "GET",
  });
}
