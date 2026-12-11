export const BACKEND_ERROR_CODES = {
  KPI_EVALUATION_STEP_REQUIRED: "KPI_EVALUATION_STEP_REQUIRED",
} as const;

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code ?? `HTTP_${status}`;
    this.details = details;
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException
    ? error.name === "AbortError"
    : error instanceof Error && error.name === "AbortError";
}

const TECHNICAL_ERROR_PATTERN =
  /SqlTransaction|SqlException|SqlClient|Npgsql|PostgreSQL|MySql|OracleException|DbUpdateException|EntityFramework|no longer usable|InternalServerError|Internal\s+Server\s+Error|Object reference not set|NullReferenceException|InvalidOperationException|ArgumentException|FormatException|KeyNotFoundException|UnauthorizedAccessException|Timeout expired|Sequence contains no elements|ECONNREFUSED|StackTrace|API_ERROR_\d+|API_OPERATION_FAILED|EVALUATION_UPDATE_REJECTED|Backend API request failed|Failed to fetch|NetworkError|Load failed/i;

export function isTechnicalError(message: string): boolean {
  return TECHNICAL_ERROR_PATTERN.test(message);
}

export function getErrorMessage(error: unknown, fallback = "Đã xảy ra lỗi. Vui lòng thử lại."): string {
  const safeFallback = isTechnicalError(fallback)
    ? "Không thể xử lý yêu cầu lúc này. Vui lòng thử lại."
    : fallback;

  if (error instanceof ApiRequestError) {
    if (error.status === 401 || error.code === "UNAUTHORIZED") {
      return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    }
    if (error.status === 403 || error.code === "FORBIDDEN") {
      const msg = error.message.trim();
      return msg && msg !== "FORBIDDEN" && !isTechnicalError(msg)
        ? msg
        : "Bạn không có quyền thực hiện thao tác này.";
    }
    const msg = error.message.trim();
    if (msg && !isTechnicalError(msg)) {
      return msg;
    }
    return safeFallback;
  }
  if (error instanceof Error) {
    const msg = error.message.trim();
    if (msg === "UNAUTHORIZED") {
      return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    }
    if (msg === "FORBIDDEN") {
      return "Bạn không có quyền thực hiện thao tác này.";
    }
    if (msg && !isTechnicalError(msg) && !msg.startsWith("INVALID_")) {
      return msg;
    }
  }
  return safeFallback;
}

function extractMessage(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") {
    return typeof payload === "string" && payload.trim() && !payload.trim().startsWith("<")
      ? payload.trim()
      : null;
  }
  const record = payload as Record<string, unknown>;
  const rawErrors = Array.isArray(payload) ? payload : record.errors;
  if (rawErrors && typeof rawErrors === "object") {
    const items = (Array.isArray(rawErrors) ? rawErrors : Object.values(rawErrors)).flat();
    const messages = items
      .map((item) => {
        if (typeof item === "string") return item.trim();
        if (item && typeof item === "object") {
          const obj = item as Record<string, unknown>;
          const text = obj.description ?? obj.Description ?? obj.message ?? obj.Message;
          return typeof text === "string" ? text.trim() : "";
        }
        return "";
      })
      .filter(Boolean);
    if (messages.length > 0) return messages.join(" • ");
  }
  for (const key of ["message", "Message", "error", "Error", "detail", "title"]) {
    const val = record[key];
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  return null;
}

function extractErrorCode(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;
  for (const key of ["errorCode", "ErrorCode", "errorcode", "code", "Code"]) {
    const val = record[key];
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  const nestedError = record.error;
  if (nestedError && typeof nestedError === "object" && !Array.isArray(nestedError)) {
    const nested = nestedError as Record<string, unknown>;
    for (const key of ["errorCode", "ErrorCode", "errorcode", "code", "Code"]) {
      const val = nested[key];
      if (typeof val === "string" && val.trim()) return val.trim();
    }
  }
  return null;
}

export async function request<T = unknown>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const url = endpoint.startsWith("/api") ? endpoint : `/api${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body !== undefined && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, {
    credentials: "include",
    cache: "no-store",
    ...options,
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") ?? "";
  let data: unknown = null;
  if (contentType.includes("application/json")) {
    const raw = await response.text();
    if (raw.trim()) {
      try {
        data = JSON.parse(raw);
      } catch {
        data = raw;
      }
    }
  } else {
    const raw = await response.text();
    data = raw || null;
  }

  if (response.status === 401) {
    throw new ApiRequestError(
      extractMessage(data) ?? "UNAUTHORIZED",
      401,
      "UNAUTHORIZED",
      data,
    );
  }
  if (response.status === 403) {
    throw new ApiRequestError(
      extractMessage(data) ?? "FORBIDDEN",
      403,
      "FORBIDDEN",
      data,
    );
  }

  if (!response.ok) {
    throw new ApiRequestError(
      extractMessage(data) ?? `API_ERROR_${response.status}`,
      response.status,
      extractErrorCode(data) ?? `API_ERROR_${response.status}`,
      data,
    );
  }

  if (
    data &&
    typeof data === "object" &&
    "success" in data &&
    (data as { success?: unknown }).success === false
  ) {
    throw new ApiRequestError(
      extractMessage(data) ?? "API_OPERATION_FAILED",
      response.status,
      extractErrorCode(data) ?? "API_OPERATION_FAILED",
      data,
    );
  }

  return data as T;
}

function parseFilename(contentDisposition: string | null, fallback: string): string {
  if (!contentDisposition) return fallback;
  const utf8Match = /filename\*=UTF-8''([^;\s]+)/i.exec(contentDisposition);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1]);
    } catch {
      return utf8Match[1];
    }
  }
  const asciiMatch = /filename="?([^";\n]+)"?/i.exec(contentDisposition);
  if (asciiMatch?.[1]) return asciiMatch[1].trim();
  return fallback;
}

export async function requestBlob(
  endpoint: string,
  options: RequestInit = {},
): Promise<{ blob: Blob; filename: string | null }> {
  const url = endpoint.startsWith("/api") ? endpoint : `/api${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body !== undefined && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, {
    credentials: "include",
    cache: "no-store",
    ...options,
    headers,
  });

  if (!response.ok) {
    let payload: unknown = null;
    try {
      const text = await response.text();
      if (text.trim()) {
        try {
          payload = JSON.parse(text);
        } catch {
          payload = text;
        }
      }
    } catch {
      payload = null;
    }
    throw new ApiRequestError(
      extractMessage(payload) ?? `API_ERROR_${response.status}`,
      response.status,
      response.status === 401 ? "UNAUTHORIZED" : response.status === 403 ? "FORBIDDEN" : `API_ERROR_${response.status}`,
      payload,
    );
  }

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
    throw new Error(extractMessage(parsed) ?? "Không thể xuất file. Vui lòng thử lại.");
  }
  if (
    contentType.includes("text/html") ||
    contentType.includes("text/plain") ||
    contentType.includes("application/problem+xml")
  ) {
    throw new Error("Không thể xuất file. Vui lòng thử lại.");
  }

  const blob = await response.blob();
  if (blob.size === 0) {
    throw new Error("File xuất ra trống. Vui lòng thử lại.");
  }
  const disposition = response.headers.get("content-disposition");
  return {
    blob,
    filename: disposition ? parseFilename(disposition, "") || null : null,
  };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

export async function downloadFile(
  endpoint: string,
  fallbackFilename: string,
  options: RequestInit = {},
): Promise<string> {
  const { blob, filename } = await requestBlob(endpoint, options);
  const finalName = filename || fallbackFilename;
  triggerBlobDownload(blob, finalName);
  return finalName;
}
