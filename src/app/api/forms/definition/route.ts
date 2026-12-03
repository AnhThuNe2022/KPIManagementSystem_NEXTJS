import { NextResponse } from "next/server";
import { proxyApiRequest } from "@/lib/api/proxy";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const evalId = url.searchParams.get("evalId");
  const isMyEval = url.searchParams.get("isMyEval");
  const stepId = url.searchParams.get("stepId");
  if (!evalId || !/^[1-9]\d*$/.test(evalId) || !["true", "false"].includes(isMyEval ?? "") || (stepId && !/^[1-9]\d*$/.test(stepId))) {
    return NextResponse.json({ message: "Invalid form definition query" }, { status: 400 });
  }
  const query = new URLSearchParams({ evalId, isMyEval: isMyEval! });
  if (stepId) query.set("stepId", stepId);
  return proxyApiRequest(request, `/forms/definition?${query}`);
}
