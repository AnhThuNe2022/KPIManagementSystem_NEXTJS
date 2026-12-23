import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import {
  parseProtectedJsonBody,
  parseSafeIdentifier,
  proxyApiRequest,
  withNoStoreHeaders,
} from "@/server/api/proxy";

export async function POST(request: Request) {
  const parsed = await parseProtectedJsonBody(request, { methodOverride: "POST" });
  if (!parsed.ok) return parsed.response;
  const { body } = parsed;

  const parsedUserId = parseSafeIdentifier(
    new URL(request.url).searchParams.get("userId"),
    "Invalid userId",
  );
  if (!parsedUserId.ok) return withNoStoreHeaders(parsedUserId.response);

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return withNoStoreHeaders(
      NextResponse.json({ message: "Invalid request payload" }, { status: 400 }),
    );
  }

  const query = new URLSearchParams({ userId: parsedUserId.id });
  return proxyApiRequest(request, `${BACKEND_PATHS.kpiReportDetail}?${query.toString()}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}
