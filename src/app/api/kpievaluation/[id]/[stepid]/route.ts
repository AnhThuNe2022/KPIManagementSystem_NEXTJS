import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { isPositiveIntId, proxyApiRequest } from "@/server/api/proxy";

const NON_NEGATIVE_INT_RE = /^\d+$/;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; stepid: string }> },
) {
  const { id, stepid } = await context.params;
  const cleanId = id?.trim() ?? "";
  const cleanStepId = stepid?.trim() ?? "";
  if (!isPositiveIntId(cleanId) || !NON_NEGATIVE_INT_RE.test(cleanStepId)) {
    return NextResponse.json({ message: "Invalid evaluation or step ID" }, { status: 400 });
  }
  return proxyApiRequest(request, BACKEND_PATHS.evaluationByIdAndStep(cleanId, cleanStepId), {
    method: "GET",
  });
}
