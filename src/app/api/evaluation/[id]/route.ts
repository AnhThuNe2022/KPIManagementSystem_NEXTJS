import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { parsePositiveIntId, proxyApiRequest, proxyJsonRequest } from "@/server/api/proxy";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const parsed = parsePositiveIntId((await context.params).id, "Invalid evaluation id");
  if (!parsed.ok) return parsed.response;
  return proxyApiRequest(request, BACKEND_PATHS.evaluationById(parsed.id), { method: "DELETE" });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const parsed = parsePositiveIntId((await context.params).id, "Invalid evaluation id");
  if (!parsed.ok) return parsed.response;
  return proxyJsonRequest(request, BACKEND_PATHS.evaluationById(parsed.id), { method: "PATCH" });
}
