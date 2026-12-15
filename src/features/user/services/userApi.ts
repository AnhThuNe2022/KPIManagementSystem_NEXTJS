import { request } from "@/lib/http/request";
import { unwrapApiData, type ApiResponse } from "@/server/api/types";
import type { ChangePasswordDto, EmployeeInforDto } from "../types";

export interface CreateEmployeeRequest {
  FullName: string;
  UserName: string;
  Email: string;
  Password: string;
  JobPositionId: number;
  DepartmentId: number;
  roles: string[];
  SystemCode: string;
  EmployeeCode: string;
  JobTitle: string;
  CompanyId: number;
}

export interface UpdateEmployeeRequest {
  FullName: string;
  UserName: string;
  JobPositionId: number;
  Email: string;
  SystemCode: string;
  roles: string[];
}

type CreateEmployeePayload = string | { id?: string; userId?: string };

export const userApi = {
  async get(userId: string, signal?: AbortSignal): Promise<EmployeeInforDto> {
    const raw = await request<EmployeeInforDto | ApiResponse<EmployeeInforDto>>(
      `/employeeinfor/infor/${encodeURIComponent(userId)}`,
      { signal },
    );
    const data = unwrapApiData(raw);
    if (!data) {
      throw new Error("Không tìm thấy thông tin nhân viên.");
    }
    return data;
  },

  async create(body: CreateEmployeeRequest): Promise<string> {
    const res = await request<CreateEmployeePayload | ApiResponse<CreateEmployeePayload>>(
      "/employeeinfor/infor",
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    );
    const unwrapped = unwrapApiData(res);
    const raw =
      typeof unwrapped === "string"
        ? unwrapped
        : unwrapped?.userId ?? unwrapped?.id ?? "";
    return String(raw).trim();
  },

  async update(userId: string, body: UpdateEmployeeRequest): Promise<void> {
    await request(`/employeeinfor/infor/${encodeURIComponent(userId)}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
  },

  async remove(userId: string): Promise<void> {
    await request(`/employeeinfor/infor/${encodeURIComponent(userId)}`, {
      method: "DELETE",
    });
  },

  async adminResetPassword(
    userId: string,
    newPassword: string,
    confirmPassword: string,
  ): Promise<void> {
    await request(`/employeeinfor/password/${encodeURIComponent(userId)}`, {
      method: "POST",
      body: JSON.stringify({
        CurrentPassword: null,
        NewPassword: newPassword,
        ConfirmPassword: confirmPassword,
        isAdmin: true,
      }),
    });
  },

  async changePassword(
    userId: string | undefined,
    payload: ChangePasswordDto,
  ): Promise<{ success?: boolean; ok?: boolean; message?: string }> {
    if (!userId) throw new Error("Không xác định được mã tài khoản người dùng.");
    return request<{ success?: boolean; ok?: boolean; message?: string }>(
      `/employeeinfor/password/${encodeURIComponent(userId)}`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
  },
};
