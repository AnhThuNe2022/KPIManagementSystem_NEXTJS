import { NextResponse } from "next/server";
import { BACKEND_PATHS, POSITIVE_INT_ID_RE } from "@/server/adapters/backendContracts";
import { proxyApiRequest } from "@/server/api/proxy";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const evalId = searchParams.get("evalId")?.trim() ?? "";
  const isMyEval = searchParams.get("isMyEval")?.trim() ?? "";
  const stepId = searchParams.get("stepId")?.trim() ?? "";

  if (
    !POSITIVE_INT_ID_RE.test(evalId) ||
    (isMyEval !== "true" && isMyEval !== "false") ||
    (stepId !== "" && !POSITIVE_INT_ID_RE.test(stepId))
  ) {
    return NextResponse.json({ message: "Invalid form definition query" }, { status: 400 });
  }

  const query = new URLSearchParams({ evalId, isMyEval });
  if (stepId) query.set("stepId", stepId);

  return proxyApiRequest(request, `${BACKEND_PATHS.formsDefinition}?${query.toString()}`, {
    method: "GET",
  });
}
