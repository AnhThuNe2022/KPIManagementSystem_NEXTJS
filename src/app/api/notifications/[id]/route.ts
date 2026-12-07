import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { parsePositiveIntId, proxyApiRequest } from "@/server/api/proxy";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const parsed = parsePositiveIntId((await context.params).id, "Invalid notification id");
  if (!parsed.ok) return parsed.response;
  return proxyApiRequest(request, BACKEND_PATHS.notificationsById(parsed.id), {
    method: "DELETE",
  });
}
