import { proxyApiRequest } from "@/lib/api/proxy";

export async function POST(request: Request) {
  const { search } = new URL(request.url);
  return proxyApiRequest(request, "/kpi/kpi-report-detail" + search);
}
