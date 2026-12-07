import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { EXPORT_MAX_JSON_BYTES, parseProtectedJsonBody, proxyApiRequest } from "@/server/api/proxy";

export async function POST(request: Request) {
  const parsed = await parseProtectedJsonBody(request, { maxBytes: EXPORT_MAX_JSON_BYTES });
  if (!parsed.ok) return parsed.response;
  const { body } = parsed;

  if (body !== undefined && (typeof body !== "object" || body === null || Array.isArray(body))) {
    return NextResponse.json({ message: "Request body must be a JSON object" }, { status: 400 });
  }

  return proxyApiRequest(request, BACKEND_PATHS.kpiReportsExport, {
    method: "POST",
    body: JSON.stringify(body ?? {}),
    responseType: "response",
  });
}
