import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { parsePositiveIntId, proxyApiRequest, proxyJsonRequest } from "@/server/api/proxy";

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const parsed = parsePositiveIntId((await context.params).id, "Invalid id");
  if (!parsed.ok) return parsed.response;
  return proxyJsonRequest(request, BACKEND_PATHS.conditionById(parsed.id), { method: "PUT" });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const parsed = parsePositiveIntId((await context.params).id, "Invalid id");
  if (!parsed.ok) return parsed.response;
  return proxyApiRequest(request, BACKEND_PATHS.conditionById(parsed.id), { method: "DELETE" });
}
