"use client";

import { useEffect, useRef } from "react";
import { CheckCircledIcon, CrossCircledIcon, ExclamationTriangleIcon, PaperPlaneIcon, TrashIcon } from "@radix-ui/react-icons";

export type EvaluationAction = "submit" | "delete" | "approve" | "reject";

type Props = {
  action: EvaluationAction | null;
  busy: boolean;
  comment?: string;
  onCommentChange?: (comment: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
};

const copy = {
  submit: {
    title: "Gửi bản đánh giá đi duyệt?",
    description: "Hệ thống sẽ lưu các thay đổi hiện tại trước khi chuyển bản đánh giá sang bước phê duyệt.",
    confirm: "Gửi duyệt",
    Icon: PaperPlaneIcon,
  },
  delete: {
    title: "Xóa bản đánh giá này?",
    description: "Bản đánh giá sẽ bị xóa và không thể khôi phục. Bạn có chắc muốn tiếp tục?",
    confirm: "Xóa bản đánh giá",
    Icon: TrashIcon,
  },
  approve: {
    title: "Duyệt bản đánh giá này?",
    description: "Bản đánh giá sẽ được chuyển sang bước tiếp theo trong quy trình.",
    confirm: "Duyệt",
    Icon: CheckCircledIcon,
  },
  reject: {
    title: "Trả bản đánh giá về?",
    description: "Vui lòng nhập lý do trả bản đánh giá.",
    confirm: "Trả về",
    Icon: CrossCircledIcon,
  },
} as const;

export function EvaluationActionDialog({ action, busy, comment = "", onCommentChange, onCancel, onConfirm }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const selected = action ? copy[action] : null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (action && !dialog.open) dialog.showModal();
    if (!action && dialog.open) dialog.close();
  }, [action]);

  if (!selected) return null;
  const Icon = selected.Icon;

  return <dialog
    ref={dialogRef}
    aria-labelledby="evaluation-action-title"
    aria-describedby="evaluation-action-description"
    onCancel={(event) => { event.preventDefault(); if (!busy) onCancel(); }}
    onClick={(event) => { if (event.target === event.currentTarget && !busy) onCancel(); }}
    className="m-auto w-[min(460px,calc(100%-2rem))] rounded-2xl border border-[rgb(var(--color-border))] bg-[rgb(var(--color-surface))] p-0 text-[rgb(var(--color-text))] shadow-2xl backdrop:bg-black/45"
  >
    <div className="p-6 sm:p-7">
      <div className={`mb-4 grid h-12 w-12 place-items-center rounded-2xl ${action === "delete" || action === "reject" ? "bg-[rgb(var(--color-accent)/.12)] text-[rgb(var(--color-accent))]" : "bg-[rgb(var(--color-brand)/.12)] text-[rgb(var(--color-brand))]"}`}>
        {action === "delete" ? <ExclamationTriangleIcon className="h-6 w-6" aria-hidden="true" /> : <Icon className="h-6 w-6" aria-hidden="true" />}
      </div>
      <h2 id="evaluation-action-title" className="text-lg font-bold">{selected.title}</h2>
      <p id="evaluation-action-description" className="mt-2 text-sm leading-6 text-[rgb(var(--color-muted))]">{selected.description}</p>
      {action === "reject" && <label className="mt-4 block space-y-1.5">
        <span className="text-sm font-medium">Lý do trả về</span>
        <textarea
          autoFocus
          value={comment}
          disabled={busy}
          required
          rows={4}
          onChange={(event) => onCommentChange?.(event.target.value)}
          className="w-full rounded-lg border border-[rgb(var(--color-border))] bg-[rgb(var(--color-page))] px-3 py-2.5 text-sm outline-none focus:border-[rgb(var(--color-brand))] focus:ring-2 focus:ring-[rgb(var(--color-brand)/.15)] disabled:opacity-70"
        />
      </label>}
      <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" autoFocus={action !== "reject"} disabled={busy} onClick={onCancel} className="min-h-11 rounded-lg border border-[rgb(var(--color-border))] px-4 text-sm font-semibold transition hover:bg-[rgb(var(--color-page))] disabled:opacity-60">Quay lại</button>
        <button type="button" disabled={busy || (action === "reject" && !comment.trim())} onClick={onConfirm} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-white transition disabled:cursor-wait disabled:opacity-60 ${action === "delete" || action === "reject" ? "bg-[rgb(var(--color-accent))] hover:brightness-95" : "bg-[rgb(var(--color-brand))] hover:bg-[rgb(var(--color-brand-strong))]"}`}>
          {busy && <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
          {busy ? "Đang xử lý…" : selected.confirm}
        </button>
      </div>
    </div>
  </dialog>;
}
