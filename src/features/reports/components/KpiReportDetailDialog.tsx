"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import {
  BackpackIcon,
  BarChartIcon,
  Cross2Icon,
  FileTextIcon,
} from "@radix-ui/react-icons";
import { companyLogos } from "@/features/company/companyLogos";
import {
  employeeInitials,
  formatScore,
  scoreTierOf,
  type KpiReportItemDto,
} from "../types";

type Props = {
  row: KpiReportItemDto | null;
  companyFullName?: string;
  scopeSummary: string;
  onClose: () => void;
};

export function KpiReportDetailDialog({
  row,
  companyFullName,
  scopeSummary,
  onClose,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (row) {
      if (!el.open) el.showModal();
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prevOverflow;
        if (el.open) el.close();
      };
    }
    if (el.open) el.close();
  }, [row]);

  if (!row) return null;

  const hasScore = Number.isFinite(row.scoreAvg);
  const scorePercent = hasScore ? Math.max(0, Math.min(100, row.scoreAvg)) : 0;
  const scoreMeta = hasScore ? scoreTierOf(scorePercent) : null;
  const companyKey = row.companyName?.trim().toUpperCase() ?? "";
  const logoSrc = (companyKey && companyLogos[companyKey]) || "/brand/deoca-icon.svg";

  return (
    <dialog
      ref={dialogRef}
      className="hr-reports__dialog"
      aria-labelledby="hr-reports-detail-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <header className="hr-reports__dialogHeader">
        <span className="hr-reports__dialogIcon" aria-hidden="true">
          <BarChartIcon />
        </span>
        <div className="hr-reports__dialogHeading">
          <h2 id="hr-reports-detail-title">Chi tiết các bản đánh giá</h2>
          <p>{scopeSummary}</p>
        </div>
        <button
          type="button"
          className="hr-reports__dialogClose"
          aria-label="Đóng hộp thoại chi tiết"
          onClick={onClose}
        >
          <Cross2Icon aria-hidden="true" />
        </button>
      </header>

      <div className="hr-reports__dialogBody">
        <section className="hr-reports__dialogIdentity" aria-label="Thông tin nhân sự">
          <span className="hr-reports__avatar hr-reports__avatar--lg" aria-hidden="true">
            {employeeInitials(row.fullName)}
          </span>
          <div className="hr-reports__dialogPerson">
            <h3>{row.fullName}</h3>
            <div className="hr-reports__dialogMeta">
              {row.systemsCode ? <span className="hr-reports__code">{row.systemsCode}</span> : null}
              <span className="hr-reports__companyBadge" title={companyFullName || row.companyName || ""}>
                <Image src={logoSrc} alt="" width={16} height={16} />
                <strong>{row.companyName || "—"}</strong>
              </span>
              {row.departmentName ? <span className="hr-reports__deptMeta">{row.departmentName}</span> : null}
            </div>
          </div>
        </section>

        <section className="hr-reports__dialogHighlights" aria-label="Tổng quan điểm">
          <div className="hr-reports__highlightCard">
            <span className="hr-reports__highlightLabel">Điểm trung bình theo kỳ</span>
            <div className="hr-reports__highlightScoreRow">
              <strong className="hr-reports__highlightNumber">
                {hasScore ? formatScore(row.scoreAvg) : "—"}
              </strong>
              {scoreMeta ? (
                <span className="hr-reports__tierBadge" data-tier={scoreMeta.tier}>
                  {scoreMeta.label}
                </span>
              ) : null}
            </div>
            {scoreMeta ? (
              <div className="hr-reports__scoreTrack hr-reports__scoreTrack--lg" aria-hidden="true">
                <span data-tier={scoreMeta.tier} style={{ width: `${scorePercent}%` }} />
              </div>
            ) : null}
          </div>

          <div className="hr-reports__highlightCard">
            <span className="hr-reports__highlightLabel">Số kỳ đã đánh giá</span>
            <div className="hr-reports__highlightScoreRow">
              <strong className="hr-reports__highlightNumber">{row.evaluationCount}</strong>
              <span className="hr-reports__highlightUnit">kỳ</span>
            </div>
            <p className="hr-reports__highlightSub">
              {(row.evaluationTypeNames ?? []).join(" · ") || "—"}
            </p>
          </div>
        </section>

        <dl className="hr-reports__dialogFacts">
          <div>
            <dt>
              <BackpackIcon aria-hidden="true" />
              Chức vụ
            </dt>
            <dd>
              {row.jobPositionName?.length ? (
                <div className="hr-reports__tagGroup">
                  {row.jobPositionName.map((position) => (
                    <span key={position} className="hr-reports__roleBadge">
                      {position}
                    </span>
                  ))}
                </div>
              ) : (
                "—"
              )}
            </dd>
          </div>
          <div>
            <dt>
              <FileTextIcon aria-hidden="true" />
              Đơn vị công tác
            </dt>
            <dd>{companyFullName || row.companyName || "—"}</dd>
          </div>
        </dl>
      </div>

      <footer className="hr-reports__dialogFooter">
        <button type="button" className="hr-reports__btn hr-reports__btn--primary" onClick={onClose}>
          Đóng
        </button>
      </footer>
    </dialog>
  );
}
