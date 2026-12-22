"use client";

import React, {
  Fragment,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  CheckCheck,
  ChevronDown,
  Clock,
  FileText,
  Info,
  MessagesSquare,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Send,
  Users,
  X,
} from "lucide-react";
import { hashAvatarTone, InlineErrorBanner, SurfaceDialog } from "@/components/ds";
import { useAuth } from "@/features/auth/AuthProvider";
import { getInitials } from "@/lib/format/formatters";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";
import { notificationApi } from "../services/notificationApi";
import { EnumCodeNoti, type NotificationItem } from "../types";

interface NotificationConversationDialogProps {
  notification: NotificationItem;
  onClose: () => void;
}

const clockFormatter = new Intl.DateTimeFormat("vi-VN", {
  hour: "2-digit",
  minute: "2-digit",
});

const dayFormatter = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) || date.getFullYear() <= 1 ? null : date;
}

function getDayKey(date: Date | null): string {
  if (!date) return "";
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function formatDayLabel(date: Date | null): string {
  if (!date) return "";
  const now = new Date();
  const todayKey = getDayKey(now);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const key = getDayKey(date);
  if (key === todayKey) return "Hôm nay";
  if (key === getDayKey(yesterday)) return "Hôm qua";
  return dayFormatter.format(date);
}

function AdminNoticeCard({
  message,
  variant = "dossier",
}: {
  message: string;
  variant?: "dossier" | "inline";
}) {
  const [expanded, setExpanded] = useState(false);
  const lines = message
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const [headline = message, ...details] = lines;

  return (
    <div
      className="ds-conv-adminNotice data-[variant=inline]:rounded-[14px] data-[variant=inline]:border data-[variant=inline]:border-[var(--ribbon-blue-border)] data-[variant=inline]:px-3.5 data-[variant=inline]:py-3"
      data-variant={variant}
    >
      <div className="ds-conv-dossierHeadline relative flex items-start gap-2 rounded-[11px] border border-[var(--ribbon-blue-border)] py-2.5 pl-4 pr-3">
        {variant === "inline" ? (
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        ) : null}
        <p className="m-0 text-xs font-semibold leading-relaxed text-primary">{headline}</p>
      </div>

      {details.length > 0 ? (
        <div className="mt-2.5 flex flex-col gap-2">
          {details.map((line, index) => {
            const colonIndex = line.indexOf(":");
            const hasLabel = colonIndex > 0 && colonIndex <= 24;
            if (!hasLabel) {
              return (
                <p key={index} className="m-0 text-xs leading-relaxed text-secondary">
                  {line}
                </p>
              );
            }

            const label = line.slice(0, colonIndex).trim();
            const value = line.slice(colonIndex + 1).trim();
            const items = value
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean);

            if (label.toLocaleLowerCase("vi") === "đã gửi tới" && items.length >= 3) {
              return (
                <div key={index} className="rounded-[10px] border border-border bg-surface px-[11px] py-[9px]">
                  <button
                    type="button"
                    className="flex w-full cursor-pointer items-center justify-between gap-2 border-0 bg-transparent p-0 text-left text-[12.5px] font-semibold text-secondary hover:text-primary"
                    aria-expanded={expanded}
                    onClick={() => setExpanded((open) => !open)}
                  >
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                      <span className="truncate">
                        {label} · <strong className="font-bold text-primary">{items.length} người nhận</strong>
                      </span>
                    </span>
                    <ChevronDown
                      className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 data-[open=true]:rotate-180"
                      data-open={expanded ? "true" : undefined}
                      aria-hidden="true"
                    />
                  </button>

                  {expanded ? (
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {items.map((recipient, itemIndex) => (
                        <li
                          key={itemIndex}
                          className="ds-conv-recipientChip inline-flex list-none items-center rounded-[7px] border border-border px-2 py-0.5 text-[11.5px] font-medium text-primary"
                        >
                          {recipient}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              );
            }

            return (
              <div key={index} className="rounded-[10px] border border-border bg-surface px-[11px] py-[9px]">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-secondary">
                  {label}
                </span>
                <p className="mt-0.5 mb-0 break-words text-xs leading-relaxed text-primary">
                  {value}
                </p>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export function NotificationConversationDialog({
  notification,
  onClose,
}: NotificationConversationDialogProps) {
  const { user } = useAuth();
  const currentUserId = user?.id ?? "";
  const alertGroupId = notification.alertGroupId ?? "";

  const titleId = useId();
  const dossierId = useId();
  const bodyRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [messages, setMessages] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [reply, setReply] = useState("");
  const [replyError, setReplyError] = useState("");
  const [dossierOpen, setDossierOpen] = useState(true);
  const [mobileDossierExpanded, setMobileDossierExpanded] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!alertGroupId || !currentUserId) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setIsUnauthorized(false);

    notificationApi
      .getConversation(alertGroupId, currentUserId, controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) setMessages(rows);
      })
      .catch((cause: unknown) => {
        if (isAbortError(cause) || controller.signal.aborted) return;
        const unauth = cause instanceof ApiRequestError && cause.status === 401;
        setIsUnauthorized(unauth);
        setError(
          unauth
            ? "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
            : getErrorMessage(cause, "Không tải được cuộc trao đổi khiếu nại."),
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [alertGroupId, currentUserId, revision]);

  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [reply]);

  const peer = useMemo(
    () =>
      messages.find(
        (item) =>
          item.codeNoti !== EnumCodeNoti.COMPLAINT_ADMIN &&
          item.senderUserId &&
          item.senderUserId !== currentUserId,
      ) ??
      messages.find((item) => item.senderUserId && item.senderUserId !== currentUserId) ??
      (notification.senderUserId && notification.senderUserId !== currentUserId
        ? notification
        : null),
    [currentUserId, messages, notification],
  );

  const recipientUserId = peer?.senderUserId ?? notification.senderUserId ?? "";

  const canSend =
    !submitting &&
    Boolean(reply.trim()) &&
    Boolean(currentUserId) &&
    Boolean(recipientUserId);

  async function sendReply() {
    const message = reply.trim();
    if (submitting || !message || !currentUserId || !recipientUserId) return;

    setSubmitting(true);
    setReplyError("");
    try {
      await notificationApi.sendMessage({
        alertGroupId,
        userId: recipientUserId,
        senderUserId: currentUserId,
        codeNoti: EnumCodeNoti.RESOLVED,
        message,
        resolvedAt: new Date().toISOString(),
        resolvedBy: currentUserId,
      });
      setReply("");
      setRevision((value) => value + 1);
    } catch (cause: unknown) {
      const unauth = cause instanceof ApiRequestError && cause.status === 401;
      setReplyError(
        unauth
          ? "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
          : getErrorMessage(cause, "Không gửi được nội dung. Vui lòng thử lại."),
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendReply();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (canSend) void sendReply();
    }
  }

  const peerName = peer?.userName?.trim() || peer?.senderUserId || "";
  const peerCode = peer?.userSystemCode?.trim() || "";
  const openingNotice = useMemo(
    () => messages.find((item) => item.codeNoti === EnumCodeNoti.COMPLAINT_ADMIN),
    [messages],
  );
  const thread = useMemo(
    () => (openingNotice ? messages.filter((item) => item !== openingNotice) : messages),
    [messages, openingNotice],
  );
  const openedOn = openingNotice ? parseDate(openingNotice.createdAt) : null;
  const showDossierPane = Boolean(openingNotice) && dossierOpen;

  return (
    <SurfaceDialog
      isOpen
      onOpenChange={(open) => {
        if (!open && !submitting) onClose();
      }}
      purpose="info"
      width="min(940px, calc(100vw - 24px))"
      maxHeight="min(680px, calc(100dvh - 36px))"
      className="ds-conv-dialog overflow-hidden rounded-[20px] border border-[var(--shell-sidebar-edge)]"
      labelledBy={titleId}
    >
      <div className="grid h-[min(640px,calc(100dvh-44px))] grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-surface max-[721px]:h-[calc(100dvh-28px)]">
        {/* Clean Deoca Top-Stripe Header */}
        <header className="ds-conv-hero relative flex items-center justify-between gap-3 border-b border-border px-5 pb-[15px] pt-[18px] max-[721px]:px-3.5 max-[721px]:pb-3 max-[721px]:pt-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="ds-conv-heroIcon inline-grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl text-[var(--shell-on-wedge)]" aria-hidden="true">
              <MessagesSquare className="h-5 w-5" />
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id={titleId} className="m-0 truncate text-[17.5px] font-extrabold leading-[1.25] tracking-[-0.02em] text-primary">
                  Trao đổi khiếu nại
                </h2>
                {thread.length > 0 ? (
                  <span className="inline-flex h-[22px] items-center rounded-full border border-[var(--ribbon-blue-border)] bg-[var(--ribbon-blue-bg)] px-[9px] text-[11.5px] font-bold tabular-nums text-[var(--ribbon-blue-ink)]">
                    {thread.length} tin nhắn
                  </span>
                ) : null}
              </div>
              {peerName ? (
                <div className="mt-1 flex min-w-0 items-center gap-1.5">
                  <span
                    className="ds-avatar-grad h-5 w-5 text-[10px]"
                    data-tone={hashAvatarTone(peerName)}
                    aria-hidden="true"
                  >
                    {getInitials(peerName, "?")}
                  </span>
                  <span className="truncate text-[13px] font-semibold text-secondary">{peerName}</span>
                  {peerCode ? <span className="ds-company-pill">{peerCode}</span> : null}
                </div>
              ) : (
                <p className="m-0 mt-0.5 truncate text-[13px] font-semibold text-secondary">
                  Kênh trao đổi và phản hồi thông tin nhân sự
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {openingNotice ? (
              <button
                type="button"
                className="ds-conv-heroBtn inline-grid h-9 w-9 cursor-pointer place-items-center rounded-[10px] border border-border bg-surface text-secondary disabled:cursor-default disabled:opacity-45 max-[721px]:hidden"
                aria-label={dossierOpen ? "Ẩn hồ sơ khiếu nại" : "Hiện hồ sơ khiếu nại"}
                title={dossierOpen ? "Ẩn hồ sơ khiếu nại" : "Hiện hồ sơ khiếu nại"}
                aria-pressed={dossierOpen}
                onClick={() => setDossierOpen((open) => !open)}
              >
                {dossierOpen ? (
                  <PanelRightClose className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <PanelRightOpen className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            ) : null}
            <button
              type="button"
              className="ds-conv-heroBtn inline-grid h-9 w-9 cursor-pointer place-items-center rounded-[10px] border border-border bg-surface text-secondary disabled:cursor-default disabled:opacity-45"
              aria-label="Tải lại tin nhắn"
              title="Tải lại tin nhắn"
              disabled={loading || submitting}
              data-spinning={loading && messages.length > 0 ? "true" : undefined}
              onClick={() => setRevision((value) => value + 1)}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="ds-conv-heroBtn inline-grid h-9 w-9 cursor-pointer place-items-center rounded-[10px] border border-border bg-surface text-secondary disabled:cursor-default disabled:opacity-45"
              aria-label="Đóng hộp thoại"
              title="Đóng"
              disabled={submitting}
              onClick={onClose}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Flipped Two-Pane Workspace: Primary Thread Left + Collapsible Dossier Right */}
        <div
          className="grid min-h-0 grid-cols-[minmax(0,1fr)] data-[has-dossier=true]:grid-cols-[minmax(0,1fr)_clamp(256px,31%,304px)] max-[721px]:data-[has-dossier=true]:grid-cols-[minmax(0,1fr)] max-[721px]:data-[has-dossier=true]:grid-rows-[auto_minmax(0,1fr)]"
          data-has-dossier={showDossierPane ? "true" : "false"}
        >
          <section className="grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)_auto]" aria-label="Luồng trao đổi">
            <div
              ref={bodyRef}
              className="ds-conv-body min-h-0 overflow-y-auto overscroll-contain px-5 py-[18px] max-[721px]:px-3 max-[721px]:py-3.5"
              aria-busy={loading}
              aria-label="Lịch sử tin nhắn"
              tabIndex={0}
            >
              {loading && messages.length === 0 ? (
                <div className="flex min-h-full flex-col items-center justify-center gap-3 px-4 py-7" role="status">
                  <span className="ds-conv-spinner h-7 w-7 rounded-full border-[2.5px] border-[var(--ribbon-blue-border)] border-t-[var(--deoca-blue)]" aria-hidden="true" />
                  <p className="m-0 text-sm font-medium text-secondary">
                    Đang tải cuộc trao đổi…
                  </p>
                </div>
              ) : error ? (
                <div className="p-4">
                  <InlineErrorBanner
                    message={error}
                    isUnauthorized={isUnauthorized}
                    loginNextPath="/notifications"
                    onRetry={() => setRevision((value) => value + 1)}
                  />
                </div>
              ) : thread.length === 0 ? (
                <div className="flex min-h-full flex-col items-center justify-center gap-3 px-4 py-7">
                  <span className="ds-conv-emptyOrb inline-grid h-[54px] w-[54px] place-items-center rounded-2xl border border-[var(--ribbon-blue-border)] text-accent" aria-hidden="true">
                    <MessagesSquare className="h-6 w-6" />
                  </span>
                  <p className="m-0 max-w-xs text-center text-sm font-medium text-secondary">
                    Chưa có tin nhắn nào. Hãy viết phản hồi bên dưới để bắt đầu trao đổi.
                  </p>
                </div>
              ) : (
                <ol className="m-0 flex list-none flex-col gap-1 p-0">
                  {thread.map((entry, index) => {
                    const prev = thread[index - 1];
                    const next = thread[index + 1];
                    const entryDate = parseDate(entry.createdAt);
                    const prevDate = prev ? parseDate(prev.createdAt) : null;
                    const nextDate = next ? parseDate(next.createdAt) : null;
                    const dayKey = getDayKey(entryDate);
                    const prevDayKey = getDayKey(prevDate);
                    const nextDayKey = getDayKey(nextDate);
                    const showDayDivider = Boolean(dayKey) && dayKey !== prevDayKey;

                    if (entry.codeNoti === EnumCodeNoti.COMPLAINT_ADMIN) {
                      return (
                        <Fragment key={entry.id}>
                          {showDayDivider ? (
                            <li className="ds-conv-dayDivider my-3 mb-2 flex items-center gap-2.5 first:mt-0" aria-hidden="true">
                              <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums text-secondary">
                                {formatDayLabel(entryDate)}
                              </span>
                            </li>
                          ) : null}
                          <li className="mx-auto my-2.5 w-[min(100%,480px)]">
                            <AdminNoticeCard message={entry.message} variant="inline" />
                          </li>
                        </Fragment>
                      );
                    }

                    const isMine = entry.senderUserId === currentUserId;
                    const sameAsPrev =
                      !showDayDivider &&
                      Boolean(prev) &&
                      prev.codeNoti !== EnumCodeNoti.COMPLAINT_ADMIN &&
                      prev.senderUserId === entry.senderUserId;
                    const sameAsNext =
                      Boolean(next) &&
                      next.codeNoti !== EnumCodeNoti.COMPLAINT_ADMIN &&
                      next.senderUserId === entry.senderUserId &&
                      dayKey === nextDayKey;

                    const senderName =
                      entry.userName?.trim() || entry.senderUserId || "Người dùng";
                    const senderCode = entry.userSystemCode?.trim() || "";
                    const time = entryDate ? clockFormatter.format(entryDate) : "";

                    return (
                      <Fragment key={entry.id}>
                        {showDayDivider ? (
                          <li className="ds-conv-dayDivider my-3 mb-2 flex items-center gap-2.5 first:mt-0" aria-hidden="true">
                            <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums text-secondary">
                              {formatDayLabel(entryDate)}
                            </span>
                          </li>
                        ) : null}
                        <li
                          className="ds-conv-msg mt-2.5 flex items-end gap-[9px] data-[grouped=true]:mt-0.5 data-[mine=true]:justify-end"
                          data-mine={isMine ? "true" : "false"}
                          data-grouped={sameAsPrev ? "true" : undefined}
                          data-has-next={sameAsNext ? "true" : undefined}
                        >
                          {!isMine ? (
                            <span
                              className="w-8 shrink-0 data-[hidden=true]:invisible"
                              data-hidden={sameAsPrev ? "true" : undefined}
                              aria-hidden="true"
                            >
                              {!sameAsPrev ? (
                                <span
                                  className="ds-avatar-grad h-8 w-8 text-xs"
                                  data-tone={hashAvatarTone(senderName)}
                                >
                                  {getInitials(senderName, "?")}
                                </span>
                              ) : null}
                            </span>
                          ) : null}

                          <div className="ds-conv-content flex min-w-0 max-w-[min(78%,490px)] flex-col items-start max-[721px]:max-w-[86%]">
                            {!isMine && !sameAsPrev ? (
                              <div className="mb-1 ml-1 flex max-w-full items-center gap-1.5">
                                <span className="truncate text-xs font-bold text-primary">
                                  {senderName}
                                </span>
                                {senderCode ? (
                                  <span className="ds-company-pill">{senderCode}</span>
                                ) : null}
                              </div>
                            ) : null}

                            <div
                              className={`ds-conv-bubble flex max-w-full flex-wrap items-end gap-x-2.5 gap-y-1.5 border px-[13px] py-2.5 ${
                                isMine
                                  ? "border-transparent text-[var(--shell-on-wedge)]"
                                  : "border-border bg-surface text-primary"
                              }`}
                            >
                              <p
                                className={`ds-conv-text m-0 min-w-0 flex-1 whitespace-pre-wrap text-[14px] leading-[1.52] [overflow-wrap:anywhere] ${
                                  isMine ? "text-[var(--shell-on-wedge)]" : "text-primary"
                                }`}
                              >
                                {entry.message}
                              </p>
                              {time ? (
                                <span
                                  className={`ds-conv-meta ml-auto inline-flex shrink-0 items-center gap-[3px] text-[11px] leading-[1.2] tabular-nums ${
                                    isMine
                                      ? "text-[color-mix(in_srgb,var(--shell-on-wedge)_82%,transparent)]"
                                      : "text-secondary"
                                  }`}
                                >
                                  <time dateTime={entry.createdAt ?? undefined}>{time}</time>
                                  {isMine ? (
                                    <CheckCheck className="h-3 w-3 opacity-80" aria-hidden="true" />
                                  ) : null}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </li>
                      </Fragment>
                    );
                  })}
                </ol>
              )}
            </div>

            <form className="border-t border-border bg-surface px-[18px] pb-[11px] pt-3 max-[721px]:px-3 max-[721px]:py-2.5" onSubmit={handleSubmit}>
              {replyError ? (
                <p className="m-0 mb-2 text-xs font-semibold text-error" role="alert">
                  {replyError}
                </p>
              ) : null}

              <div className="ds-conv-composer flex items-end gap-2 rounded-[14px] py-1.5 pl-3 pr-1.5">
                <textarea
                  ref={textareaRef}
                  rows={1}
                  aria-label="Nhập nội dung phản hồi"
                  className="min-h-[38px] max-h-[120px] w-full min-w-0 flex-1 resize-none border-0 bg-transparent px-0.5 py-[7px] text-[14px] leading-[1.5] text-primary outline-none placeholder:text-secondary"
                  value={reply}
                  disabled={submitting || !notification.senderUserId}
                  placeholder={
                    notification.senderUserId
                      ? "Viết phản hồi cho cuộc trao đổi..."
                      : "Không xác định được người nhận phản hồi."
                  }
                  onChange={(event) => {
                    setReply(event.target.value);
                    if (replyError) setReplyError("");
                  }}
                  onKeyDown={handleKeyDown}
                />
                <button
                  type="submit"
                  className="ds-conv-sendBtn inline-flex h-[38px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border-0 px-[15px] text-[13.5px] font-bold text-[var(--shell-on-wedge)] disabled:cursor-not-allowed disabled:text-secondary disabled:shadow-none"
                  disabled={!canSend}
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>{submitting ? "Đang gửi" : "Gửi"}</span>
                </button>
              </div>

              <p className="m-0 ml-0.5 mt-1.5 text-[11.5px] text-secondary max-[721px]:hidden">
                <kbd className="ds-conv-kbd inline-block rounded-[5px] border border-border px-[5px] font-sans text-[11px] font-semibold text-primary">Enter</kbd> để gửi ·{" "}
                <kbd className="ds-conv-kbd inline-block rounded-[5px] border border-border px-[5px] font-sans text-[11px] font-semibold text-primary">Shift + Enter</kbd> xuống dòng
              </p>
            </form>
          </section>

          {showDossierPane && openingNotice ? (
            <aside
              className="ds-conv-dossier flex min-h-0 flex-col border-l border-border max-[721px]:-order-1 max-[721px]:max-h-[min(38dvh,250px)] max-[721px]:border-b max-[721px]:border-l-0 max-[721px]:border-border"
              aria-label="Hồ sơ khiếu nại"
              data-mobile-expanded={mobileDossierExpanded ? "true" : "false"}
            >
              <div className="flex items-center gap-2.5 border-b border-border px-4 pb-3 pt-3.5">
                <span className="inline-grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[10px] border border-[var(--ribbon-orange-border)] bg-[var(--ribbon-orange-bg)] text-[var(--ribbon-orange-ink)]" aria-hidden="true">
                  <FileText className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="m-0 text-sm font-bold text-primary">Hồ sơ khiếu nại</h3>
                  {openedOn ? (
                    <time
                      className="mt-0.5 inline-flex items-center gap-1 text-xs tabular-nums text-secondary"
                      dateTime={openingNotice.createdAt ?? undefined}
                    >
                      <Clock className="h-3 w-3 opacity-75" aria-hidden="true" />
                      <span>
                        {dayFormatter.format(openedOn)} · {clockFormatter.format(openedOn)}
                      </span>
                    </time>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="hidden h-9 w-9 cursor-pointer place-items-center rounded-[9px] border border-border bg-surface text-primary max-[721px]:inline-grid"
                  aria-label="Mở rộng hồ sơ khiếu nại"
                  aria-expanded={mobileDossierExpanded}
                  aria-controls={dossierId}
                  onClick={() => setMobileDossierExpanded((open) => !open)}
                >
                  <ChevronDown
                    className="h-4 w-4 transition-transform duration-150 data-[open=true]:rotate-180"
                    data-open={mobileDossierExpanded ? "true" : undefined}
                    aria-hidden="true"
                  />
                </button>
              </div>

              <div id={dossierId} className="ds-conv-dossierBody min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3.5">
                <AdminNoticeCard message={openingNotice.message} variant="dossier" />
              </div>
            </aside>
          ) : null}
        </div>
      </div>
    </SurfaceDialog>
  );
}
