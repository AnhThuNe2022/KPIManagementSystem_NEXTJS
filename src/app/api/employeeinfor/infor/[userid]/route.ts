import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { proxyApiRequest, proxyJsonRequest } from "@/server/api/proxy";

export async function GET(request: Request, context: { params: Promise<{ userid: string }> }) {
  const { userid } = await context.params;
  if (!userid?.trim()) {
    return NextResponse.json({ message: "Thiếu mã nhân viên (userId)." }, { status: 400 });
  }
  return proxyApiRequest(request, BACKEND_PATHS.employeeInfor(userid), { method: "GET" });
}

export async function PATCH(request: Request, context: { params: Promise<{ userid: string }> }) {
  const { userid } = await context.params;
  if (!userid?.trim()) {
    return NextResponse.json({ message: "Thiếu mã nhân viên (userId)." }, { status: 400 });
  }
  return proxyJsonRequest(request, BACKEND_PATHS.employeeInfor(userid), { method: "PATCH" });
}

export async function DELETE(request: Request, context: { params: Promise<{ userid: string }> }) {
  const { userid } = await context.params;
  if (!userid?.trim()) {
    return NextResponse.json({ message: "Thiếu mã nhân viên (userId)." }, { status: 400 });
  }
  return proxyApiRequest(request, BACKEND_PATHS.employeeInfor(userid), { method: "DELETE" });
}
