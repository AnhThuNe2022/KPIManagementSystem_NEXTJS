"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Send } from "lucide-react";
import { AppTextArea, ConfirmDialog, FormDialog } from "@/components/ds";

export type EvaluationDialogAction = "submit" | "delete" | "approve" | "reject" | null;

export function KpiEvaluationActionDialog({
  action,
  busy = false,
  onClose,
  onConfirm,
}: {
  action: EvaluationDialogAction;
  busy?: boolean;
  onClose: () => void;
  onConfirm: (comment?: string) => void | Promise<void>;
}) {
  const [comment, setComment] = useState("");
  const [commentError, setCommentError] = useState("");

  useEffect(() => {
    if (action) {
      setComment("");
      setCommentError("");
    }
  }, [action]);

  if (action === "reject") {
    return (
      <FormDialog
        isOpen
        onOpenChange={(open) => {
          if (!open && !busy) onClose();
        }}
        title="Trả bản đánh giá về?"
        subtitle="Vui lòng nhập lý do trả bản đánh giá."
        width={460}
        isSubmitting={busy}
        submitLabel="Trả về"
        cancelLabel="Quay lại"
        submitDisabled={busy || !comment.trim()}
        onSubmit={() => {
          if (busy) return;
          if (!comment.trim()) {
            setCommentError("Vui lòng nhập lý do trả về.");
            return;
          }
          setCommentError("");
          return onConfirm(comment.trim());
        }}
      >
        <AppTextArea
          label="Lý do trả về"
          placeholder="Nhập lý do trả về bản đánh giá..."
          value={comment}
          onChange={(val) => {
            setComment(val);
            if (commentError) setCommentError("");
          }}
          error={commentError || undefined}
          rows={4}
          isRequired
          isDisabled={busy}
        />
      </FormDialog>
    );
  }

  const config =
    action === "delete"
      ? {
          title: "Xóa bản đánh giá này?",
          description:
            "Bản đánh giá sẽ bị xóa và không thể khôi phục. Bạn có chắc muốn tiếp tục?",
          confirmLabel: "Xóa bản đánh giá",
          confirmVariant: "destructive" as const,
          icon: <AlertTriangle className="h-5 w-5" />,
        }
      : action === "approve"
        ? {
            title: "Duyệt bản đánh giá này?",
            description:
              "Bản đánh giá sẽ được chuyển sang bước tiếp theo trong quy trình.",
            confirmLabel: "Duyệt",
            confirmVariant: "primary" as const,
            icon: <CheckCircle2 className="h-5 w-5" />,
          }
        : {
            title: "Gửi bản đánh giá đi duyệt?",
            description:
              "Hệ thống sẽ lưu các thay đổi hiện tại trước khi chuyển bản đánh giá sang bước phê duyệt.",
            confirmLabel: "Gửi duyệt",
            confirmVariant: "primary" as const,
            icon: <Send className="h-5 w-5" />,
          };

  return (
    <ConfirmDialog
      isOpen={Boolean(action)}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
      title={config.title}
      description={config.description}
      confirmLabel={config.confirmLabel}
      cancelLabel="Quay lại"
      confirmVariant={config.confirmVariant}
      icon={config.icon}
      isLoading={busy}
      onConfirm={() => onConfirm()}
    />
  );
}
