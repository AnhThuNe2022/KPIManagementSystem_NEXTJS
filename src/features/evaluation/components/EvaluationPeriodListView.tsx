"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import {
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  FileSpreadsheet,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import {
  ActiveStatus,
  AppButton,
  AppIconButton,
  ConfirmDialog,
  DataTable,
  MetricStrip,
  PageFrame,
  PageHeader,
  PeriodStatusBadge,
  PeriodTypeBadge,
  StatusFilterTabs,
  ViewModeToggle,
  pixel,
  proportional,
  useAppToast,
  type TableColumn,
} from "@/components/ds";
import { ACTIVE_FILTER_OPTIONS, normalizePeriodType } from "@/design-system/registries";
import { formatDate } from "@/lib/format/formatters";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";
import { evaluationPeriodApi } from "../services/evaluationPeriodApi";
import type { EvaluationPeriodDto } from "../types";
import { EvaluationPeriodEditorDialog } from "./EvaluationPeriodEditorDialog";

type PeriodRow = EvaluationPeriodDto & Record<string, unknown>;

const DATE_ONLY_OR_MIDNIGHT_RE = /^(\d{4})-(\d{2})-(\d{2})(?:$|T00:00(?::00(?:\.0+)?)?$)/;

function parsePeriodBoundaryMs(value: string | null | undefined, boundary: "start" | "end"): number {
  if (!value) return Number.NaN;
  const trimmed = value.trim();
  if (!trimmed) return Number.NaN;

  const dateOnly = DATE_ONLY_OR_MIDNIGHT_RE.exec(trimmed);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    if (year < 1900) return Number.NaN;
    return boundary === "end"
      ? new Date(year, month - 1, day, 23, 59, 59, 999).getTime()
      : new Date(year, month - 1, day, 0, 0, 0, 0).getTime();
  }

  const parsed = new Date(trimmed);
  if (!Number.isFinite(parsed.getTime()) || parsed.getFullYear() < 1900) {
    return Number.NaN;
  }
  return parsed.getTime();
}

function isSameLocalDay(aMs: number, bMs: number): boolean {
  const a = new Date(aMs);
  const b = new Date(bMs);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getScheduleTooltip(item: EvaluationPeriodDto): string | undefined {
  if (!item.isActive) return undefined;
  const startMs = parsePeriodBoundaryMs(item.startDate, "start");
  const endMs = parsePeriodBoundaryMs(item.endDate, "end");
  const now = Date.now();
  if (Number.isFinite(startMs) && now < startMs) return "Sắp bắt đầu";
  if (Number.isFinite(endMs)) {
    if (now > endMs) return "Đã qua hạn kết thúc";
    if (isSameLocalDay(now, endMs)) return "Hết hạn hôm nay";
    return "Đang trong thời gian đánh giá";
  }
  return undefined;
}

function countTemplates(item: EvaluationPeriodDto): number {
  if (Array.isArray(item.templatePeriodDtos) && item.templatePeriodDtos.length > 0) {
    return item.templatePeriodDtos.length;
  }
  if (Array.isArray(item.listTemplateId) && item.listTemplateId.length > 0) {
    return item.listTemplateId.length;
  }
  return item.templateId ? 1 : 0;
}

function getTemplateTooltip(item: EvaluationPeriodDto): string | undefined {
  if (!Array.isArray(item.templatePeriodDtos) || item.templatePeriodDtos.length === 0) {
    return undefined;
  }
  const names = item.templatePeriodDtos
    .map((tpl) => tpl.templateName?.trim())
    .filter((name): name is string => Boolean(name));
  return names.length > 0 ? `Biểu mẫu áp dụng: ${names.join(", ")}` : undefined;
}

function formatTimeSlot(item: EvaluationPeriodDto): string {
  const parts: string[] = [];
  if (item.month) parts.push(`T${item.month}`);
  if (item.quarter) parts.push(`Q${item.quarter}`);
  if (item.year) parts.push(String(item.year));
  return parts.join(" / ") || "—";
}

export function EvaluationPeriodListView() {
  const toast = useAppToast();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);
  const [snapshot, setSnapshot] = useState<{
    key: string;
    items: EvaluationPeriodDto[];
    total: number;
  } | null>(null);

  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("");
  const [sortDescName, setSortDescName] = useState(false);
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPeriod, setEditingPeriod] = useState<EvaluationPeriodDto | null>(null);
  const [deletingPeriod, setDeletingPeriod] = useState<EvaluationPeriodDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("evaluation-period-view");
      if (saved === "grid" || saved === "table") setViewMode(saved);
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleViewChange = (next: "table" | "grid") => {
    setViewMode(next);
    try {
      window.localStorage.setItem("evaluation-period-view", next);
    } catch {
      // ignore storage errors
    }
  };

  const isActiveFilter =
    statusFilter === "active" ? true : statusFilter === "inactive" ? false : undefined;
  const requestKey = `${page}:${pageSize}:${statusFilter}:${revision}`;

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    setUnauthorized(false);

    evaluationPeriodApi
      .getPage({ page, pageSize, isActive: isActiveFilter, signal: ctrl.signal })
      .then((res) => {
        if (ctrl.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(res.total / pageSize));
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setSnapshot({ key: requestKey, items: res.items, total: res.total });
      })
      .catch((cause) => {
        if (isAbortError(cause)) return;
        setUnauthorized(cause instanceof ApiRequestError && cause.status === 401);
        setError(getErrorMessage(cause, "Không tải được danh sách kỳ đánh giá."));
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });

    return () => ctrl.abort();
  }, [isActiveFilter, page, pageSize, requestKey]);

  const pageItems = useMemo(
    () => (snapshot?.key === requestKey ? snapshot.items : []),
    [requestKey, snapshot],
  );
  const totalItems = snapshot?.key === requestKey ? snapshot.total : 0;

  const activeCountOnPage = useMemo(
    () => pageItems.filter((p) => Boolean(p.isActive)).length,
    [pageItems],
  );
  const activePercent =
    pageItems.length > 0 ? Math.round((activeCountOnPage / pageItems.length) * 100) : 0;

  const filteredItems = useMemo<PeriodRow[]>(() => {
    const list = typeFilter
      ? pageItems.filter((item) => normalizePeriodType(item.periodType) === typeFilter)
      : pageItems;
    if (sortDescName) {
      return [...list].sort((a, b) => (b.name ?? "").localeCompare(a.name ?? "", "vi")) as PeriodRow[];
    }
    return list as PeriodRow[];
  }, [pageItems, sortDescName, typeFilter]);

  const handleConfirmDelete = async () => {
    if (!deletingPeriod) return;
    setDeleting(true);
    try {
      await evaluationPeriodApi.remove(deletingPeriod.id);
      toast("success", `Đã xóa kỳ đánh giá "${deletingPeriod.name}".`);
      setDeletingPeriod(null);
      setRevision((v) => v + 1);
    } catch (cause) {
      toast("error", getErrorMessage(cause, "Không thể xóa kỳ đánh giá."));
    } finally {
      setDeleting(false);
    }
  };

  const handleEditPeriod = useCallback((row: EvaluationPeriodDto) => {
    setEditingPeriod(row);
    setEditorOpen(true);
  }, []);

  const columns: TableColumn<PeriodRow>[] = useMemo(
    () => [
      {
        key: "id",
        header: "ID",
        headerIcon: false,
        width: pixel(60),
        renderCell: (row) => (
          <span className="font-mono text-xs font-semibold tabular-nums text-secondary">
            {row.id}
          </span>
        ),
      },
      {
        key: "periodType",
        header: "Loại kỳ",
        width: pixel(120),
        renderCell: (row) => <PeriodTypeBadge periodType={row.periodType} />,
      },
      {
        key: "name",
        header: "Tên kỳ đánh giá",
        width: proportional(2.3, { minWidth: 220 }),
        renderCell: (row) => (
          <button
            type="button"
            onClick={() => handleEditPeriod(row)}
            title={row.name || undefined}
            className="block max-w-full truncate text-left text-sm font-semibold text-accent ds-interactive hover:underline"
          >
            {row.name}
          </button>
        ),
      },
      {
        key: "year",
        header: "Năm",
        headerIcon: false,
        align: "center",
        width: pixel(72),
        renderCell: (row) => (
          <span className="text-sm tabular-nums text-primary">{row.year ?? ""}</span>
        ),
      },
      {
        key: "month",
        header: "Tháng",
        headerIcon: false,
        align: "center",
        width: pixel(80),
        renderCell: (row) => (
          <span className="text-sm tabular-nums text-primary">{row.month ?? ""}</span>
        ),
      },
      {
        key: "quarter",
        header: "Quý",
        headerIcon: false,
        align: "center",
        width: pixel(68),
        renderCell: (row) => (
          <span className="text-sm tabular-nums text-primary">{row.quarter ?? ""}</span>
        ),
      },
      {
        key: "isActive",
        header: "Trạng thái",
        width: pixel(180),
        renderCell: (row) => (
          <div className="flex flex-nowrap items-center gap-1.5 whitespace-nowrap">
            <ActiveStatus isActive={row.isActive} compact />
            {Number(row.statusPeriod) > 0 ? (
              <PeriodStatusBadge status={row.statusPeriod!} />
            ) : null}
          </div>
        ),
      },
      {
        key: "startDate",
        header: "Ngày bắt đầu",
        width: pixel(148),
        renderCell: (row) => (
          <span
            className="whitespace-nowrap text-xs tabular-nums text-secondary"
            title={getScheduleTooltip(row)}
          >
            {formatDate(row.startDate)}
          </span>
        ),
      },
      {
        key: "endDate",
        header: "Ngày kết thúc",
        width: pixel(152),
        renderCell: (row) => (
          <span
            className="whitespace-nowrap text-xs tabular-nums text-secondary"
            title={getScheduleTooltip(row)}
          >
            {formatDate(row.endDate)}
          </span>
        ),
      },
      {
        key: "actions",
        header: "Thao tác",
        headerIcon: false,
        align: "end",
        width: pixel(96),
        renderCell: (row) => (
          <div className="flex flex-nowrap items-center justify-end gap-1">
            <AppIconButton
              label="Chỉnh sửa kỳ"
              tooltip="Chỉnh sửa"
              icon={<Pencil className="h-4 w-4" />}
              onClick={() => handleEditPeriod(row)}
            />
            <AppIconButton
              label="Xóa kỳ đánh giá"
              tooltip="Xóa"
              icon={<Trash2 className="h-4 w-4 text-error" />}
              onClick={() => setDeletingPeriod(row)}
            />
          </div>
        ),
      },
    ],
    [handleEditPeriod],
  );

  return (
    <PageFrame maxWidth="full">
      <PageHeader
        artwork="organization"
        icon={<Calendar className="h-6 w-6" />}
        title="Kỳ đánh giá KPI"
        actions={
          <>
            <AppButton
              label="Làm mới"
              variant="secondary"
              size="md"
              icon={<RefreshCw className="h-4 w-4" />}
              isLoading={loading && snapshot !== null}
              onClick={() => setRevision((v) => v + 1)}
            />
            <AppButton
              label="Thêm kỳ đánh giá"
              variant="primary"
              size="md"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setEditingPeriod(null);
                setEditorOpen(true);
              }}
            />
          </>
        }
      />

      <MetricStrip
        items={[
          {
            id: "total",
            label: "Tổng số kỳ đánh giá",
            value: totalItems,
            hint: `Trang ${page} / ${Math.max(1, Math.ceil(totalItems / pageSize))}`,
            icon: <Calendar className="h-5 w-5" />,
            tone: "blue",
          },
          {
            id: "active",
            label: "Đang hoạt động (trang này)",
            value: `${activeCountOnPage} (${activePercent}%)`,
            hint: `${pageItems.length - activeCountOnPage} kỳ tạm ngưng`,
            icon: <CheckCircle2 className="h-5 w-5" />,
            tone: "green",
          },
          {
            id: "month",
            label: "Kỳ theo tháng (trang này)",
            value: pageItems.filter((p) => normalizePeriodType(p.periodType) === "Month").length,
            hint: "Nhấn tab bên dưới để lọc nhanh",
            icon: <Calendar className="h-5 w-5" />,
            tone: "orange",
          },
          {
            id: "templates",
            label: "Tổng lượt gán biểu mẫu",
            value: pageItems.reduce((sum, p) => sum + countTemplates(p), 0),
            hint: "Trên trang hiện tại",
            icon: <FileSpreadsheet className="h-5 w-5" />,
            tone: "neutral",
          },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5">
          <StatusFilterTabs
            label="Trạng thái kích hoạt"
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            items={ACTIVE_FILTER_OPTIONS.map((opt) => ({
              value: opt.value,
              label: opt.label,
              count:
                statusFilter === "all" && totalItems === pageItems.length
                  ? opt.value === "all"
                    ? totalItems
                    : opt.value === "active"
                      ? activeCountOnPage
                      : pageItems.length - activeCountOnPage
                  : opt.value === statusFilter
                    ? totalItems
                    : undefined,
            }))}
          />
          <StatusFilterTabs
            label="Loại kỳ"
            value={typeFilter}
            onChange={setTypeFilter}
            items={[
              { value: "", label: "Mọi loại" },
              { value: "None", label: "Không định kỳ" },
              { value: "Month", label: "Tháng" },
              { value: "Quarter", label: "Quý" },
              { value: "HaftYear", label: "Nửa năm" },
              { value: "Year", label: "Năm" },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <AppButton
            label={sortDescName ? "Tên: Z → A" : "Mặc định"}
            variant="secondary"
            size="sm"
            icon={<ArrowUpDown className="h-3.5 w-3.5" />}
            onClick={() => setSortDescName((v) => !v)}
          />
          <ViewModeToggle value={viewMode} onChange={handleViewChange} gridLabel="Lưới" />
        </div>
      </div>

      <DataTable
        data={filteredItems}
        columns={columns}
        idKey={(row) => String(row.id)}
        isLoading={loading}
        error={error}
        isUnauthorized={unauthorized}
        loginNextPath="/manager/kpi-evaluation-periods"
        onRetry={() => setRevision((v) => v + 1)}
        emptyTitle="Chưa có kỳ đánh giá phù hợp"
        emptyDescription={
          statusFilter !== "all" || typeFilter
            ? "Thử đặt lại bộ lọc trạng thái hoặc loại kỳ."
            : "Bắt đầu bằng việc thêm kỳ đánh giá đầu tiên."
        }
        viewMode={viewMode}
        renderCard={(row) => (
          <Card padding={4} elevation="low">
            <div className="flex h-full flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs tabular-nums text-secondary">#{row.id}</span>
                  <PeriodTypeBadge periodType={row.periodType} />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {row.statusPeriod != null ? <PeriodStatusBadge status={row.statusPeriod} /> : null}
                  <ActiveStatus isActive={row.isActive} compact />
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingPeriod(row);
                  setEditorOpen(true);
                }}
                title={row.name || undefined}
                className="whitespace-normal text-pretty [overflow-wrap:anywhere] text-left text-base font-semibold text-primary ds-interactive hover:text-accent"
              >
                {row.name}
              </button>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-secondary">
                <span className="tabular-nums">Thời gian: {formatTimeSlot(row)}</span>
                <span title={getTemplateTooltip(row)}>{countTemplates(row)} biểu mẫu</span>
              </div>
              <div title={getScheduleTooltip(row)}>
                <Text type="supporting">
                  {formatDate(row.startDate)} → {formatDate(row.endDate)}
                </Text>
              </div>
              <div className="mt-auto flex items-center justify-between border-t border-border pt-2.5">
                <span
                  className="text-xs text-secondary"
                  title={getScheduleTooltip(row)}
                >
                  {getScheduleTooltip(row) ?? "Chu kỳ đánh giá KPI"}
                </span>
                <div className="flex items-center gap-1">
                  <AppButton
                    label="Sửa"
                    variant="secondary"
                    size="sm"
                    icon={<Pencil className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setEditingPeriod(row);
                      setEditorOpen(true);
                    }}
                  />
                  <AppIconButton
                    label="Xóa kỳ"
                    tooltip="Xóa"
                    icon={<Trash2 className="h-4 w-4 text-error" />}
                    onClick={() => setDeletingPeriod(row)}
                  />
                </div>
              </div>
            </div>
          </Card>
        )}
        pagination={{
          page,
          pageSize,
          totalItems,
          onPageChange: setPage,
          onPageSizeChange: (nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          },
          itemLabel: "kỳ đánh giá",
        }}
      />

      <EvaluationPeriodEditorDialog
        isOpen={editorOpen}
        editingId={editingPeriod?.id ?? null}
        fallbackPeriod={editingPeriod}
        onOpenChange={setEditorOpen}
        onSaved={() => setRevision((v) => v + 1)}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingPeriod)}
        onOpenChange={(open) => {
          if (!open) setDeletingPeriod(null);
        }}
        title="Xóa kỳ đánh giá?"
        description={
          deletingPeriod ? (
            <>
              Bạn đang xóa{" "}
              <strong className="font-semibold text-primary">{deletingPeriod.name}</strong>. Thao
              tác này không thể hoàn tác.
            </>
          ) : (
            ""
          )
        }
        cancelLabel="Giữ lại"
        confirmLabel="Xóa kỳ đánh giá"
        isLoading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </PageFrame>
  );
}
