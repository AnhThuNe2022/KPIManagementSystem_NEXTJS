import { NextResponse } from "next/server";
import { proxyApiRequest } from "@/lib/api/proxy";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const { id } = await context.params;
  if (!/^[1-9]\d*$/.test(id)) return NextResponse.json({ message: "Invalid evaluation ID" }, { status: 400 });
  return proxyApiRequest(request, `/KPIEvaluation/review-action/${id}`);
}
