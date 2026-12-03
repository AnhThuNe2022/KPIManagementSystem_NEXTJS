import { NextResponse } from "next/server";
import { proxyApiRequest } from "@/lib/api/proxy";

type Context = { params: Promise<{ id: string; stepId: string }> };

export async function GET(request: Request, context: Context) {
  const { id, stepId } = await context.params;

  if (!/^[1-9]\d*$/.test(id) || !/^\d+$/.test(stepId)) {
    return NextResponse.json(
      { message: "Invalid evaluation or step ID" },
      { status: 400 }
    );
  }

  return proxyApiRequest(request, `/KPIEvaluation/${id}/${stepId}`);
}