import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { proxyApiRequest, proxyJsonRequest } from "@/server/api/proxy";

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!id?.trim()) return NextResponse.json({ message: "Invalid menu id" }, { status: 400 });
  return proxyJsonRequest(request, BACKEND_PATHS.menusById(id), { method: "PUT" });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!id?.trim()) return NextResponse.json({ message: "Invalid menu id" }, { status: 400 });
  return proxyApiRequest(request, BACKEND_PATHS.menusById(id), { method: "DELETE" });
}
