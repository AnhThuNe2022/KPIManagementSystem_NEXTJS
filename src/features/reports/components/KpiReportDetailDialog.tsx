"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  BackpackIcon,
  BarChartIcon,
  Cross2Icon,
  FileTextIcon,
  ReloadIcon,
} from "@radix-ui/react-icons";
import { companyLogos } from "@/features/company/companyLogos";
import { requestMessage } from "@/features/evaluation/evaluationDisplay";
import { kpiReportApi } from "../services/kpiReportApi";
import {
  employeeInitials,
  formatScore,
  scoreTierOf,
  type KpiReportDetail,
  type KpiReportFilterPayload,
  type KpiReportItemDto,
} from "../types";

type Props = {
  row: KpiReportItemDto;
  filters: KpiReportFilterPayload;
  companyFullName?: string;
  scopeSummary: string;
  onClose: () => void;
};

export function KpiReportDetailDialog({
  row,
  filters,
  companyFullName,
  scopeSummary,
  onClose,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const backdropPointerDownRef = useRef(false);
  const [detail, setDetail] = useState<KpiReportDetail | null>(null);
  const [detailError, setDetailError] = useState("");
  const [detailRevision, setDetailRevision] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      dialog.close();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setDetail(null);
    setDetailError("");
    kpiReportApi.getDetail(row.userId, filters, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setDetail(result);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setDetailError(requestMessage(cause, "Không tải được điểm từng kỳ. Vui lòng thử lại."));
        }
      });
    return () => controller.abort();
  }, [row.userId, filters, detailRevision]);

  const average = detail?.avg ?? row.scoreAvg;
  const hasScore = Number.isFinite(average);
  const scorePercent = hasScore ? Math.max(0, Math.min(100, average)) : 0;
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
      onPointerDown={(event) => {
        backdropPointerDownRef.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        const shouldClose = backdropPointerDownRef.current && event.target === event.currentTarget;
        backdropPointerDownRef.current = false;
        if (shouldClose) onClose();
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

        <section className="hr-reports__highlightCard hr-reports__periodScores" aria-labelledby="hr-reports-period-title">
          <h3 id="hr-reports-period-title">Điểm từng kỳ đánh giá</h3>
          {detailError ? (
            <div className="hr-reports__detailError" role="alert">
              <p>{detailError}</p>
              <button
                type="button"
                className="hr-reports__btn hr-reports__btn--sm"
                onClick={() => setDetailRevision((v) => v + 1)}
              >
                <ReloadIcon aria-hidden="true" />
                Thử lại
              </button>
            </div>
          ) : detail ? (
            detail.periods.length ? (
              <table>
                <thead>
                  <tr>
                    <th scope="col">Kỳ đánh giá</th>
                    <th scope="col">Điểm</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.periods.map((period, index) => (
                    <tr key={period + ":" + index}>
                      <th scope="row">{period}</th>
                      <td>{formatScore(detail.scores[index])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="hr-reports__highlightSub">Không có kỳ đánh giá nào theo bộ lọc hiện tại.</p>
            )
          ) : (
            <p className="hr-reports__highlightSub" role="status">Đang tải điểm từng kỳ…</p>
          )}
        </section>

        <section className="hr-reports__dialogHighlights" aria-label="Tổng quan điểm">
          <div className="hr-reports__highlightCard">
            <span className="hr-reports__highlightLabel">Điểm trung bình theo kỳ</span>
            <div className="hr-reports__highlightScoreRow">
              <strong className="hr-reports__highlightNumber">
                {hasScore ? formatScore(average) : "—"}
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
              <strong className="hr-reports__highlightNumber">{detail?.periods.length ?? row.evaluationCount}</strong>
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
                  {row.jobPositionName.map((position, idx) => (
                    <span key={`${position}-${idx}`} className="hr-reports__roleBadge">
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
