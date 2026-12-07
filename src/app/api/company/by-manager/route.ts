import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { parseProtectedJsonBody, proxyApiRequest } from "@/server/api/proxy";

export async function POST(request: Request) {
  const parsed = await parseProtectedJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const { body } = parsed;

  if (body !== undefined && (typeof body !== "object" || body === null || Array.isArray(body))) {
    return NextResponse.json({ message: "Body must be a JSON object" }, { status: 400 });
  }

  return proxyApiRequest(request, BACKEND_PATHS.companyByManager, {
    method: "POST",
    body: JSON.stringify(body ?? { filters: {} }),
  });
}
