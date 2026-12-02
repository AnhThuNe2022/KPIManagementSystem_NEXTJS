import { proxyApiRequest } from "@/lib/api/proxy";

type Context = { params: Promise<{ typeId: string }> };

export async function GET(request: Request, { params }: Context) {
  const { typeId } = await params;
  return proxyApiRequest(
    request,
    "/kpi-evaluation-periods/get-periods-support/" + encodeURIComponent(typeId),
  );
}
