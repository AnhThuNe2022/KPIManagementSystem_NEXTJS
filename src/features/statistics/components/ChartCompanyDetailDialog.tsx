"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  BarChartIcon,
  Cross2Icon,
  MagnifyingGlassIcon,
} from "@radix-ui/react-icons";
import {
  filterCompanyDetailRows,
  formatPercent,
  type CompanyDetailRow,
  type DetailPresenceFilter,
} from "../types";

export interface DetailCategoryTab {
  key: string;
  label: string;
  fullLabel: string;
  count: number;
}

interface ChartCompanyDetailDialogProps {
  open: boolean;
  accent: "blue" | "purple";
  title: string;
  allTabLabel: string;
  allCount: number;
  categories: readonly DetailCategoryTab[];
  selectedCategoryKey: string | null;
  onSelectCategory: (key: string | null) => void;
  rows: readonly CompanyDetailRow[];
  onClose: () => void;
}

export function ChartCompanyDetailDialog({
  open,
  accent,
  title,
  allTabLabel,
  allCount,
  categories,
  selectedCategoryKey,
  onSelectCategory,
  rows,
  onClose,
}: ChartCompanyDetailDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const backdropPointerDownRef = useRef(false);
  const titleId = useId();
  const [presenceFilter, setPresenceFilter] =
    useState<DetailPresenceFilter>("all");
  const [companySearch, setCompanySearch] = useState("");

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open) {
      openerRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (!el.open) el.showModal();
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prevOverflow;
        if (el.open) el.close();
        const opener = openerRef.current;
        openerRef.current = null;
        if (opener?.isConnected) opener.focus();
      };
    }
    if (el.open) el.close();
  }, [open]);

  function handleClose() {
    setCompanySearch("");
    setPresenceFilter("all");
    onClose();
  }

  const activeCategory = selectedCategoryKey
    ? categories.find((cat) => cat.key === selectedCategoryKey) ?? null
    : null;

  const filteredDetail = useMemo(
    () => filterCompanyDetailRows(rows, presenceFilter, companySearch),
    [companySearch, presenceFilter, rows],
  );

  const maxDetailCount = useMemo(
    () => Math.max(...rows.map((row) => row.count), 1),
    [rows],
  );

  if (!open) return null;

  const activeLabel = activeCategory ? activeCategory.fullLabel : allTabLabel;
  const activeCount = activeCategory ? activeCategory.count : allCount;
  const defaultBarColor =
    accent === "blue" ? "var(--kpi-brand-fg)" : "var(--kpi-cobalt-fg)";

  return (
    <dialog
      ref={dialogRef}
      className="hr-stats__dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        handleClose();
      }}
      onPointerDown={(event) => {
        backdropPointerDownRef.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        const shouldClose =
          backdropPointerDownRef.current && event.target === event.currentTarget;
        backdropPointerDownRef.current = false;
        if (shouldClose) handleClose();
      }}
    >
      <header className="hr-stats__dialogHeader">
        <span
          className={`hr-stats__cardAccentIcon hr-stats__cardAccentIcon--${accent}`}
          aria-hidden="true"
        >
          <BarChartIcon />
        </span>
        <div className="hr-stats__dialogHeading">
          <h2 id={titleId}>{title}</h2>
          <p>
            <span>{activeLabel}</span>
            <span className="hr-stats__dialogTotalPill">
              {activeCount.toLocaleString("vi-VN")} phiếu
            </span>
          </p>
        </div>
        <button
          type="button"
          className="hr-stats__dialogClose"
          aria-label="Đóng hộp thoại chi tiết"
          onClick={handleClose}
        >
          <Cross2Icon aria-hidden="true" />
        </button>
      </header>

      <div className="hr-stats__dialogControls">
        <div
          className="hr-stats__dialogCatPills"
          role="tablist"
          aria-label="Chọn nhóm xem chi tiết"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategoryKey === null}
            className="hr-stats__catPill"
            onClick={() => onSelectCategory(null)}
          >
            <span>Tất cả</span>
            <strong>{allCount.toLocaleString("vi-VN")}</strong>
          </button>
          {categories.map((cat) => (
            <button
              key={cat.key}
              type="button"
              role="tab"
              aria-selected={selectedCategoryKey === cat.key}
              className="hr-stats__catPill"
              title={cat.fullLabel}
              onClick={() => onSelectCategory(cat.key)}
            >
              <span>{cat.label}</span>
              <strong>{cat.count.toLocaleString("vi-VN")}</strong>
            </button>
          ))}
        </div>

        <div className="hr-stats__dialogToolbar">
          <div
            className="hr-stats__presenceBar"
            data-active-index={
              presenceFilter === "all" ? 0 : presenceFilter === "active" ? 1 : 2
            }
            role="group"
            aria-label="Lọc theo đơn vị có dữ liệu"
          >
            <button
              type="button"
              aria-pressed={presenceFilter === "all"}
              onClick={() => setPresenceFilter("all")}
            >
              Tất cả ({filteredDetail.allCount})
            </button>
            <button
              type="button"
              aria-pressed={presenceFilter === "active"}
              onClick={() => setPresenceFilter("active")}
            >
              Có phát sinh ({filteredDetail.activeCount})
            </button>
            <button
              type="button"
              aria-pressed={presenceFilter === "zero"}
              onClick={() => setPresenceFilter("zero")}
            >
              Không có gì ({filteredDetail.zeroCount})
            </button>
          </div>

          <div className="hr-stats__dialogSearch">
            <MagnifyingGlassIcon aria-hidden="true" />
            <input
              type="search"
              value={companySearch}
              onChange={(event) => setCompanySearch(event.target.value)}
              placeholder="Tìm tên hoặc mã công ty…"
              aria-label="Tìm tên hoặc mã công ty"
            />
            {companySearch && (
              <button
                type="button"
                className="hr-stats__searchClear"
                onClick={() => setCompanySearch("")}
                aria-label="Xóa từ khóa tìm kiếm"
              >
                <Cross2Icon aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="hr-stats__dialogList">
        {filteredDetail.visibleRows.length ? (
          filteredDetail.visibleRows.map((row) => (
            <div
              key={row.company.id}
              className="hr-stats__dialogRow"
              data-empty={!row.hasData || undefined}
            >
              <div className="hr-stats__dialogIdentity">
                <span
                  className="hr-stats__companyCode"
                  title={row.company.name}
                >
                  <span className="hr-stats__companyIconSlot" aria-hidden="true">
                    {row.company.logo ? (
                      <Image
                        src={row.company.logo}
                        alt=""
                        width={15}
                        height={15}
                      />
                    ) : (
                      <span
                        className="hr-stats__companyDot"
                        style={{ background: row.color }}
                      />
                    )}
                  </span>
                  <span>{row.company.code}</span>
                </span>

                <div className="hr-stats__dialogNameCol">
                  <span className="hr-stats__dialogCompanyName">
                    {row.company.name}
                  </span>
                  {selectedCategoryKey === null && row.breakdown.length > 0 && (
                    <div className="hr-stats__detailBreakdown">
                      {row.breakdown.map((b, idx) => (
                        <span key={`${b.label}-${idx}`} className="hr-stats__miniTag">
                          <i style={{ background: b.color }} aria-hidden="true" />
                          {b.label}: {b.count}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="hr-stats__detailBarTrack" aria-hidden="true">
                {row.hasData ? (
                  <span
                    className="hr-stats__detailBarFill"
                    style={{
                      transform: `scaleX(${Math.max(0.03, row.count / maxDetailCount)})`,
                      background:
                        row.color === "#94a3b8" ? defaultBarColor : row.color,
                    }}
                  />
                ) : (
                  <span className="hr-stats__detailBarEmpty" />
                )}
              </div>

              <div className="hr-stats__detailMetric">
                {row.hasData ? (
                  <>
                    <strong>{row.count.toLocaleString("vi-VN")}</strong>
                    <small>({formatPercent(row.sharePct)})</small>
                  </>
                ) : (
                  <span className="hr-stats__zeroPill">0 · Chưa có</span>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="hr-stats__detailEmptyMsg">
            Không có công ty nào khớp điều kiện lọc hiện tại.
          </div>
        )}
      </div>
    </dialog>
  );
}
