import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { parseProtectedJsonBody, proxyApiRequest, withNoStoreHeaders } from "@/server/api/proxy";

const MAX_EMAIL_ALERT_ITEMS = 500;

export async function POST(request: Request) {
  const parsed = await parseProtectedJsonBody(request, { methodOverride: "POST" });
  if (!parsed.ok) return parsed.response;
  const { body } = parsed;

  if (!Array.isArray(body) || body.length === 0 || body.length > MAX_EMAIL_ALERT_ITEMS) {
    return withNoStoreHeaders(
      NextResponse.json(
        { message: `Items payload must contain between 1 and ${MAX_EMAIL_ALERT_ITEMS} items` },
        { status: 400 },
      ),
    );
  }
  return proxyApiRequest(request, BACKEND_PATHS.evaluationSendEmailAlert, {
    method: "POST",
    body: JSON.stringify(body),
  });
}
