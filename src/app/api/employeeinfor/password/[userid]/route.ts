import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { parseSafeIdentifier, proxyJsonRequest } from "@/server/api/proxy";

export async function POST(request: Request, context: { params: Promise<{ userid: string }> }) {
  const parsed = parseSafeIdentifier((await context.params).userid, "Mã nhân viên (userId) không hợp lệ.");
  if (!parsed.ok) return parsed.response;
  return proxyJsonRequest(request, BACKEND_PATHS.employeePassword(parsed.id), { method: "POST" });
}
