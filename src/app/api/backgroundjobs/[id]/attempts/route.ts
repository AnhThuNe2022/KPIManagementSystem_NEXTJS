import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { parsePositiveIntId, proxyApiRequest } from "@/server/api/proxy";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const parsed = parsePositiveIntId((await context.params).id, "Invalid job id");
  if (!parsed.ok) return parsed.response;
  return proxyApiRequest(request, BACKEND_PATHS.backgroundJobAttempts(parsed.id), { method: "GET" });
}
