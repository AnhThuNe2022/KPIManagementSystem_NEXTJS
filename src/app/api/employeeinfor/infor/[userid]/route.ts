import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { parseSafeIdentifier, proxyApiRequest, proxyJsonRequest } from "@/server/api/proxy";

export async function GET(request: Request, context: { params: Promise<{ userid: string }> }) {
  const parsed = parseSafeIdentifier((await context.params).userid, "Mã nhân viên (userId) không hợp lệ.");
  if (!parsed.ok) return parsed.response;
  return proxyApiRequest(request, BACKEND_PATHS.employeeInfor(parsed.id), { method: "GET" });
}

export async function PATCH(request: Request, context: { params: Promise<{ userid: string }> }) {
  const parsed = parseSafeIdentifier((await context.params).userid, "Mã nhân viên (userId) không hợp lệ.");
  if (!parsed.ok) return parsed.response;
  return proxyJsonRequest(request, BACKEND_PATHS.employeeInfor(parsed.id), { method: "PATCH" });
}

export async function DELETE(request: Request, context: { params: Promise<{ userid: string }> }) {
  const parsed = parseSafeIdentifier((await context.params).userid, "Mã nhân viên (userId) không hợp lệ.");
  if (!parsed.ok) return parsed.response;
  return proxyApiRequest(request, BACKEND_PATHS.employeeInfor(parsed.id), { method: "DELETE" });
}
