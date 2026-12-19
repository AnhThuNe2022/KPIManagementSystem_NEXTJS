import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { parseProtectedJsonBody, proxyApiRequest, withNoStoreHeaders } from "@/server/api/proxy";

const MAX_BATCH_IDS = 500;

export async function POST(request: Request) {
  const parsed = await parseProtectedJsonBody(request, { methodOverride: "POST" });
  if (!parsed.ok) return parsed.response;
  const { body } = parsed;

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return withNoStoreHeaders(
      NextResponse.json({ message: "Invalid request payload" }, { status: 400 }),
    );
  }

  const record = body as Record<string, unknown>;
  const ids = record.Ids ?? record.ids;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > MAX_BATCH_IDS) {
    return withNoStoreHeaders(
      NextResponse.json(
        { message: `Ids must be an array of 1 to ${MAX_BATCH_IDS} items` },
        { status: 400 },
      ),
    );
  }

  return proxyApiRequest(request, BACKEND_PATHS.evaluationReviewActionMany, {
    method: "POST",
    body: JSON.stringify(body),
  });
}
