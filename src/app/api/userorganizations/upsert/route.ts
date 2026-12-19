import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import {
  assertProtectedMutation,
  parseSafeIdentifier,
  proxyJsonRequest,
  withNoStoreHeaders,
} from "@/server/api/proxy";

export async function POST(request: Request) {
  const denied = await assertProtectedMutation(request, { methodOverride: "POST" });
  if (denied) return denied;

  const parsedUserId = parseSafeIdentifier(
    new URL(request.url).searchParams.get("userId"),
    "Mã nhân viên (userId) không hợp lệ.",
  );
  if (!parsedUserId.ok) return withNoStoreHeaders(parsedUserId.response);

  return proxyJsonRequest(request, BACKEND_PATHS.userOrgUpsert(parsedUserId.id), {
    method: "POST",
    defaultBody: [],
  });
}
