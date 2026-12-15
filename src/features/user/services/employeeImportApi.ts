import { request } from "@/lib/http/request";
import { unwrapApiData, type ApiResponse } from "@/server/api/types";
import {
  normalizeImportConfirmResult,
  normalizeImportValidateResult,
  type EmployeeImportConfirmResult,
  type EmployeeImportMode,
  type EmployeeImportPreviewResult,
} from "../utils/employeeImportNormalizer";
import { employeeListApi } from "./employeeListApi";

export type {
  EmployeeImportAction,
  EmployeeImportConfirmResult,
  EmployeeImportFilterMode,
  EmployeeImportMode,
  EmployeeImportPreviewItem,
  EmployeeImportPreviewResult,
} from "../utils/employeeImportNormalizer";

export interface EmployeeImportConfirmPayload {
  sessionId: string;
  selectedRows: number[];
}

const VALIDATE_ENDPOINTS: Record<EmployeeImportMode, string> = {
  import: "/export-file/import/validate",
  "update-systemcode": "/export-file/import/validate-update-systemcode",
};

const CONFIRM_ENDPOINTS: Record<EmployeeImportMode, string> = {
  import: "/export-file/import/confirm",
  "update-systemcode": "/export-file/import/confirm-update-systemcode",
};

export const employeeImportApi = {
  downloadTemplate(signal?: AbortSignal): Promise<string> {
    return employeeListApi.downloadTemplate(signal);
  },

  async validate(
    mode: EmployeeImportMode,
    file: File,
    signal?: AbortSignal,
    fieldName = "file",
  ): Promise<EmployeeImportPreviewResult> {
    const formData = new FormData();
    formData.append(fieldName, file);

    const raw = await request<unknown | ApiResponse<unknown>>(VALIDATE_ENDPOINTS[mode], {
      method: "POST",
      body: formData,
      signal,
    });
    return normalizeImportValidateResult(unwrapApiData(raw));
  },

  async confirm(
    mode: EmployeeImportMode,
    payload: EmployeeImportConfirmPayload,
    signal?: AbortSignal,
  ): Promise<EmployeeImportConfirmResult> {
    const raw = await request<unknown | ApiResponse<unknown>>(CONFIRM_ENDPOINTS[mode], {
      method: "POST",
      body: JSON.stringify({
        SessionId: payload.sessionId,
        SelectedRows: payload.selectedRows,
      }),
      signal,
    });
    return normalizeImportConfirmResult(unwrapApiData(raw), payload.selectedRows.length);
  },
};
