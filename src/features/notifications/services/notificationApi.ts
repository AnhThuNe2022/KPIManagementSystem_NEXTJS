import { emitAppEvent, NOTIFICATIONS_CHANGED_EVENT } from "@/lib/events/appEvents";
import { request } from "@/lib/http/request";
import { unwrapPagedResult } from "@/server/api/types";
import type { NotificationDto, NotificationItem, NotificationPage } from "../types";

export const notificationApi = {
  async get(params: {
    page?: number;
    pageSize?: number;
    signal?: AbortSignal;
  } = {}): Promise<NotificationPage> {
    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 10;

    const first = await request<NotificationPage>(
      `/notifications?page=${page}&pagesize=${pageSize}`,
      { signal: params.signal },
    );

    const firstPaged = unwrapPagedResult<NotificationItem>(first);
    return {
      unreadCount: Number(first?.unreadCount ?? 0),
      total: firstPaged.total,
      items: firstPaged.items,
      page: Number(first?.page ?? page),
      pageSize: Number(first?.pageSize ?? pageSize),
    };
  },

  async getConversation(
    alertGroupId: string,
    userId: string,
    signal?: AbortSignal,
  ): Promise<NotificationItem[]> {
    const params = new URLSearchParams({ alertGroupId, userId });
    const res = await request<NotificationItem[]>(
      `/notifications/conversation?${params.toString()}`,
      { signal },
    );
    return Array.isArray(res) ? res : [];
  },

  async markRead(id: number): Promise<void> {
    await request(`/notifications/mark-read/${id}`, { method: "POST" });
    emitAppEvent(NOTIFICATIONS_CHANGED_EVENT);
  },

  async markAllRead(): Promise<void> {
    await request("/notifications/mark-all-read", { method: "POST" });
    emitAppEvent(NOTIFICATIONS_CHANGED_EVENT);
  },

  async deleteOne(id: number): Promise<void> {
    await request(`/notifications/${id}`, { method: "DELETE" });
    emitAppEvent(NOTIFICATIONS_CHANGED_EVENT);
  },

  async deleteAll(): Promise<void> {
    await request("/notifications/all", { method: "DELETE" });
    emitAppEvent(NOTIFICATIONS_CHANGED_EVENT);
  },

  async sendMessage(
    payload: NotificationDto,
    options?: { silentEvent?: boolean },
  ): Promise<NotificationDto> {
    const res = await request<NotificationDto>("/notifications/sendmessage", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (!options?.silentEvent) {
      emitAppEvent(NOTIFICATIONS_CHANGED_EVENT);
    }
    return res;
  },
};
