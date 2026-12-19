import { emitAppEvent, NOTIFICATIONS_CHANGED_EVENT } from "@/lib/events/appEvents";
import { request } from "@/lib/http/request";
import { unwrapPagedResult } from "@/server/api/types";
import type { NotificationDto, NotificationItem, NotificationPage } from "../types";

const MAX_NOTIFICATION_PAGES = 50;

export const notificationApi = {
  async get(params: {
    page?: number;
    pageSize?: number;
    all?: boolean;
    signal?: AbortSignal;
  } = {}): Promise<NotificationPage> {
    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 10;

    const first = await request<NotificationPage>(
      `/notifications?page=${page}&pagesize=${pageSize}`,
      { signal: params.signal },
    );

    const firstPaged = unwrapPagedResult<NotificationItem>(first);
    const normalizedFirst: NotificationPage = {
      unreadCount: Number(first?.unreadCount ?? 0),
      total: firstPaged.total,
      items: firstPaged.items,
      page: Number(first?.page ?? page),
      pageSize: Number(first?.pageSize ?? pageSize),
    };

    if (!params.all || normalizedFirst.items.length >= normalizedFirst.total) {
      return normalizedFirst;
    }

    const collected: NotificationItem[] = [...normalizedFirst.items];
    const effectivePageSize = Math.max(
      1,
      normalizedFirst.items.length > 0 && normalizedFirst.items.length < normalizedFirst.total
        ? Math.min(normalizedFirst.pageSize || pageSize, normalizedFirst.items.length)
        : normalizedFirst.pageSize || pageSize,
    );
    const totalPages = Math.min(
      MAX_NOTIFICATION_PAGES,
      Math.ceil(normalizedFirst.total / effectivePageSize),
    );
    for (
      let nextPage = 2;
      nextPage <= totalPages && collected.length < normalizedFirst.total;
      nextPage += 1
    ) {
      if (params.signal?.aborted) break;
      const chunk = await request<NotificationPage>(
        `/notifications?page=${nextPage}&pagesize=${effectivePageSize}`,
        { signal: params.signal },
      );
      if (Array.isArray(chunk?.items) && chunk.items.length > 0) {
        collected.push(...chunk.items);
      } else {
        break;
      }
    }

    return {
      ...normalizedFirst,
      items: collected,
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
