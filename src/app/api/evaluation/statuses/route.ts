import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { parsePositiveIntId, proxyApiRequest } from "@/server/api/proxy";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const templatePeriodId = searchParams.get("templateperiodid")?.trim() ?? "";
  const templateId = searchParams.get("templateid")?.trim() ?? "";

  if (!templatePeriodId && !templateId) {
    return NextResponse.json(
      { message: "templateid or templateperiodid is required" },
      { status: 400 },
    );
  }

  const query = new URLSearchParams({ "Filters[isactive]": "true" });

  if (templatePeriodId) {
    const parsed = parsePositiveIntId(templatePeriodId, "Invalid templateperiodid");
    if (!parsed.ok) return parsed.response;
    query.set("Filters[templateperiodid]", parsed.id);
  }

  if (templateId) {
    const parsed = parsePositiveIntId(templateId, "Invalid templateid");
    if (!parsed.ok) return parsed.response;
    query.set("Filters[templateid]", parsed.id);
  }

  return proxyApiRequest(request, `${BACKEND_PATHS.evaluationStatuses}?${query.toString()}`, {
    method: "GET",
  });
}
