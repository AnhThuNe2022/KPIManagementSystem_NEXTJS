import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { parsePositiveIntId, proxyApiRequest } from "@/server/api/proxy";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const parsed = parsePositiveIntId((await context.params).id, "Invalid evaluation id");
  if (!parsed.ok) return parsed.response;
  return proxyApiRequest(request, BACKEND_PATHS.evaluationApprovalFilter, {
    method: "POST",
    body: JSON.stringify({ Filters: { KpiId: parsed.id } }),
  });
}
