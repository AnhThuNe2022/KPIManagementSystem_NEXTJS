import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { parsePositiveIntId, proxyApiRequest } from "@/server/api/proxy";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const templatePeriodId =
    (searchParams.get("templatePeriodId") ?? searchParams.get("templateperiodid"))?.trim() ?? "";
  const templateId =
    (searchParams.get("templateid") ?? searchParams.get("templateId"))?.trim() ?? "";

  if (!templatePeriodId && !templateId) {
    return NextResponse.json(
      { message: "templatePeriodId or templateid is required" },
      { status: 400 },
    );
  }

  const query = new URLSearchParams();

  if (templatePeriodId) {
    const parsed = parsePositiveIntId(templatePeriodId, "Invalid templatePeriodId");
    if (!parsed.ok) return parsed.response;
    query.set("templatePeriodId", parsed.id);
  }

  if (templateId) {
    const parsed = parsePositiveIntId(templateId, "Invalid templateid");
    if (!parsed.ok) return parsed.response;
    query.set("templateid", parsed.id);
  }

  return proxyApiRequest(
    request,
    `${BACKEND_PATHS.evaluationGenerateSteps}?${query.toString()}`,
    { method: "GET" },
  );
}
