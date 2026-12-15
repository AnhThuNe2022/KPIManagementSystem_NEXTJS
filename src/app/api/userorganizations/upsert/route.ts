import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { proxyJsonRequest } from "@/server/api/proxy";

export function POST(request: Request) {
  const userId = new URL(request.url).searchParams.get("userId")?.trim() ?? "";
  if (!userId) {
    return NextResponse.json({ message: "Thiếu tham số mã nhân viên (userId)." }, { status: 400 });
  }
  return proxyJsonRequest(request, BACKEND_PATHS.userOrgUpsert(userId), {
    method: "POST",
    defaultBody: [],
  });
}
