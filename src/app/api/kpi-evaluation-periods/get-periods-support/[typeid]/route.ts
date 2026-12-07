import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { parsePositiveIntId, proxyApiRequest } from "@/server/api/proxy";

export async function GET(
  request: Request,
  context: { params: Promise<{ typeid: string }> },
) {
  const parsed = parsePositiveIntId((await context.params).typeid, "Invalid evaluation type id");
  if (!parsed.ok) return parsed.response;

  return proxyApiRequest(request, BACKEND_PATHS.periodGetSupport(parsed.id), {
    method: "GET",
  });
}
