import { NextResponse } from "next/server";
import { BACKEND_PATHS, POSITIVE_INT_ID_RE } from "@/server/adapters/backendContracts";
import { proxyJsonRequest } from "@/server/api/proxy";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!POSITIVE_INT_ID_RE.test(id)) {
    return NextResponse.json({ message: "Invalid evaluation id" }, { status: 400 });
  }
  return proxyJsonRequest(request, BACKEND_PATHS.evaluationReviewAction(id), { method: "POST" });
}
