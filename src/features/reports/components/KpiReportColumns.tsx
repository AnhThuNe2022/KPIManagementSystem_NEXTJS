"use client";

import React from "react";
import {
  AppButton,
  CompanyChip,
  TagBadge,
  UserIdentityCell,
  pixel,
  proportional,
  type TableColumn,
} from "@/components/ds";
import type { CompanyDto } from "@/features/company/types";
import type { KpiReportItemDto, ReportTableRow } from "../types";
import { formatScore, roleBadgeTone, scoreTierOf } from "../utils";

export function buildKpiReportColumns(
  companyByCodeOrId: Map<string, CompanyDto>,
  onViewDetail: (row: KpiReportItemDto) => void,
): TableColumn<ReportTableRow>[] {
  return [
    {
      key: "systemsCode",
      header: "Mã HT",
      width: pixel(124),
      renderCell: (item) => (
        <span
          className="block whitespace-nowrap font-mono text-xs font-semibold tabular-nums text-secondary"
          title={item.systemsCode || undefined}
        >
          {item.systemsCode || "—"}
        </span>
      ),
    },
    {
      key: "fullName",
      header: "Nhân viên",
      width: proportional(1.8, { minWidth: 160 }),
      renderCell: (item) => <UserIdentityCell name={item.fullName} size="sm" />,
    },
    {
      key: "companyName",
      header: "Công ty",
      width: pixel(114),
      renderCell: (item) => {
        const companyCode = item.companyName?.trim() ?? "";
        const companyKey = companyCode.toUpperCase();
        const companyInfo =
          companyByCodeOrId.get(String(item.companyId ?? "")) ??
          (companyKey ? companyByCodeOrId.get(companyKey) : undefined);
        return (
          <CompanyChip
            companyCode={companyCode || null}
            companyName={companyInfo?.companyName || companyCode || null}
          />
        );
      },
    },
    {
      key: "departmentName",
      header: "Phòng ban",
      width: proportional(1.3, { minWidth: 124 }),
      renderCell: (item) => (
        <span
          className="block min-w-0 truncate text-sm text-primary"
          title={item.departmentName || undefined}
        >
          {item.departmentName || "—"}
        </span>
      ),
    },
    {
      key: "jobPositionName",
      header: "Chức vụ",
      width: proportional(1.5, { minWidth: 128 }),
      renderCell: (item) =>
        item.jobPositionName?.length ? (
          <div className="flex min-w-0 flex-wrap gap-1">
            {item.jobPositionName.map((position, idx) => (
              <TagBadge
                key={`${position}-${idx}`}
                label={position}
                tone={roleBadgeTone(position)}
              />
            ))}
          </div>
        ) : (
          <span className="text-sm text-secondary">—</span>
        ),
    },
    {
      key: "evaluationCount",
      header: "Số kỳ",
      headerIcon: false,
      width: pixel(74),
      align: "center",
      renderCell: (item) => <TagBadge label={String(item.evaluationCount)} tone="blue" />,
    },
    {
      key: "evaluationTypeNames",
      header: "Loại bản đánh giá",
      width: proportional(1.4, { minWidth: 126 }),
      renderCell: (item) => {
        const text = (item.evaluationTypeNames ?? []).join(", ") || "—";
        return (
          <span className="block min-w-0 truncate text-sm text-secondary" title={text}>
            {text}
          </span>
        );
      },
    },
    {
      key: "scoreAvg",
      header: "Điểm TB",
      width: pixel(126),
      align: "end",
      renderCell: (item) => {
        const hasScore = Number.isFinite(item.scoreAvg);
        const score = hasScore ? item.scoreAvg : 0;
        const scorePercent = hasScore ? Math.max(0, Math.min(100, score)) : 0;
        const tier = hasScore ? scoreTierOf(scorePercent) : null;

        return (
          <div className="inline-flex max-w-full items-center justify-end gap-1.5 whitespace-nowrap [word-break:keep-all]">
            {tier ? (
              <div
                className="hidden h-1.5 w-7 shrink-0 overflow-hidden rounded-full bg-track xl:block"
                role="progressbar"
                aria-valuenow={Math.round(scorePercent)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Điểm trung bình ${formatScore(score)} trên 100`}
              >
                <div
                  className={`h-full rounded-full ${tier.barClass}`}
                  style={{ width: `${scorePercent}%` }}
                />
              </div>
            ) : null}
            <strong
              className={`shrink-0 whitespace-nowrap text-right text-sm font-bold tabular-nums ${
                tier ? tier.textClass : "text-secondary"
              }`}
            >
              {hasScore ? formatScore(score) : "—"}
            </strong>
          </div>
        );
      },
    },
    {
      key: "actions",
      header: "Thao tác",
      width: pixel(108),
      align: "end",
      headerIcon: false,
      renderCell: (item) => (
        <AppButton
          label="Xem"
          variant="secondary"
          size="sm"
          onClick={() => onViewDetail(item)}
        />
      ),
    },
  ];
}
