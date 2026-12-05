import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { proxyApiRequest, readJsonBody } from "@/server/api/proxy";

export async function GET(request: Request, context: { params: Promise<{ userid: string }> }) {
  const { userid } = await context.params;
  if (!userid?.trim()) {
    return NextResponse.json({ message: "userId is required" }, { status: 400 });
  }
  return proxyApiRequest(request, BACKEND_PATHS.employeeInfor(userid), { method: "GET" });
}

export async function PATCH(request: Request, context: { params: Promise<{ userid: string }> }) {
  const { userid } = await context.params;
  if (!userid?.trim()) {
    return NextResponse.json({ message: "userId is required" }, { status: 400 });
  }
  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 });
  }
  return proxyApiRequest(request, BACKEND_PATHS.employeeInfor(userid), {
    method: "PATCH",
    body: JSON.stringify(body ?? {}),
  });
}

export async function DELETE(request: Request, context: { params: Promise<{ userid: string }> }) {
  const { userid } = await context.params;
  if (!userid?.trim()) {
    return NextResponse.json({ message: "userId is required" }, { status: 400 });
  }
  return proxyApiRequest(request, BACKEND_PATHS.employeeInfor(userid), { method: "DELETE" });
}
