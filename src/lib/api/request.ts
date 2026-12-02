function extractErrorMessage(data: unknown, fallback: string): string {
  if (typeof data === "string") return data.trim() || fallback;
  if (!data || typeof data !== "object") return fallback;

  const record = data as Record<string, unknown>;
  const rawErrors = Array.isArray(data) ? data : record.errors;
  if (rawErrors && typeof rawErrors === "object") {
    const items = (Array.isArray(rawErrors) ? rawErrors : Object.values(rawErrors)).flat();
    const messages = items
      .map((item) => {
        if (typeof item === "string") return item.trim();
        if (item && typeof item === "object") {
          const text = (item as Record<string, unknown>).description ?? (item as Record<string, unknown>).message;
          return typeof text === "string" ? text.trim() : "";
        }
        return "";
      })
      .filter(Boolean);
    if (messages.length) return messages.join(" • ");
  }

  const text = record.message ?? record.detail ?? record.title;
  return typeof text === "string" && text.trim() ? text.trim() : fallback;
}

export async function request<T = unknown>(endpoint: string, options: RequestInit = {}, responseType?: "response"): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  const response = await fetch("/api" + endpoint, {
    ...options, headers, credentials: "include", cache: "no-store",
  });
  if (response.status === 401) throw new Error("UNAUTHORIZED");
  if (response.status === 403) throw new Error("FORBIDDEN");
  if (response.ok && responseType === "response") return response as T;
  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  let data: unknown;
  if (response.status !== 204) {
    const text = await response.text();
    if (contentType.includes("json")) {
      if (text.trim()) {
        try {
          data = JSON.parse(text);
        } catch {
          data = text;
        }
      }
    } else {
      data = text;
    }
  }
  const failedFlag = Boolean(
    data && typeof data === "object" && (data as { success?: unknown }).success === false,
  );
  if (!response.ok || failedFlag) {
    const fallback = response.ok ? "API_OPERATION_FAILED" : "API_ERROR_" + response.status;
    throw new Error(extractErrorMessage(data, fallback));
  }
  return data as T;
}

export async function requestBlob(
  endpoint: string,
  options: RequestInit = {},
): Promise<{ blob: Blob; filename?: string }> {
  const response = await request<Response>(endpoint, options, "response");
  if (response.status === 204) {
    throw new Error("Không có dữ liệu phù hợp để xuất file.");
  }
  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  if (contentType.includes("json")) {
    const text = await response.text();
    let parsed: unknown = text;
    if (text.trim()) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
    }
    throw new Error(extractErrorMessage(parsed, "Không thể xuất file. Vui lòng thử lại."));
  }
  if (contentType.includes("text/html")) {
    throw new Error("Không thể xuất file. Vui lòng thử lại.");
  }
  const disposition = response.headers.get("content-disposition");
  const encodedName = disposition?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  let filename = disposition?.match(/filename="?([^";]+)"?/i)?.[1]?.trim() || undefined;
  if (encodedName) {
    try { filename = decodeURIComponent(encodedName.trim()); } catch { filename = encodedName.trim(); }
  }
  const blob = await response.blob();
  if (blob.size === 0) {
    throw new Error("File xuất ra trống. Vui lòng thử lại.");
  }
  return {
    blob,
    filename,
  };
}

export async function downloadFile(endpoint: string, options: RequestInit, fallbackFilename: string) {
  const { blob, filename } = await requestBlob(endpoint, options);
  options.signal?.throwIfAborted();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename || fallbackFilename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
