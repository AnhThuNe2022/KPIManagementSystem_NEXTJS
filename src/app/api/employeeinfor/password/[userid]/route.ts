import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { proxyJsonRequest } from "@/server/api/proxy";

export async function POST(request: Request, context: { params: Promise<{ userid: string }> }) {
  const { userid } = await context.params;
  if (!userid?.trim()) {
    return NextResponse.json({ message: "Thiếu mã nhân viên (userId)." }, { status: 400 });
  }
  return proxyJsonRequest(request, BACKEND_PATHS.employeePassword(userid), { method: "POST" });
}
