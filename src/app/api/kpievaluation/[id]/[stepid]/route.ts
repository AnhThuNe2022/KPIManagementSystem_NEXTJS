import { NextResponse } from "next/server";
import { BACKEND_PATHS, POSITIVE_INT_ID_RE } from "@/server/adapters/backendContracts";
import { proxyApiRequest } from "@/server/api/proxy";

const NON_NEGATIVE_INT_RE = /^\d+$/;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; stepid: string }> },
) {
  const { id, stepid } = await context.params;
  if (!POSITIVE_INT_ID_RE.test(id) || !NON_NEGATIVE_INT_RE.test(stepid)) {
    return NextResponse.json({ message: "Invalid evaluation or step ID" }, { status: 400 });
  }
  return proxyApiRequest(request, BACKEND_PATHS.evaluationByIdAndStep(id, stepid), {
    method: "GET",
  });
}
