import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { parseProtectedJsonBody, proxyApiRequest } from "@/server/api/proxy";

export async function POST(request: Request) {
  const parsed = await parseProtectedJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const { body } = parsed;

  if (!Array.isArray(body) || body.length === 0) {
    return NextResponse.json({ message: "Items payload must be a non-empty array" }, { status: 400 });
  }
  return proxyApiRequest(request, BACKEND_PATHS.evaluationSendEmailAlert, {
    method: "POST",
    body: JSON.stringify(body),
  });
}
