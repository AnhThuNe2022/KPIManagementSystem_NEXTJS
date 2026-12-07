import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { parsePositiveIntId, proxyJsonRequest } from "@/server/api/proxy";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const parsed = parsePositiveIntId((await context.params).id, "Invalid evaluation id");
  if (!parsed.ok) return parsed.response;
  return proxyJsonRequest(request, BACKEND_PATHS.evaluationReviewAction(parsed.id), {
    method: "POST",
  });
}
