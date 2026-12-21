import { CompanyChip, TagBadge, pixel, type TableColumn } from "@/components/ds";
import type { B2ImportPreviewRow, B2MonthExtraData } from "../types";
import { formatCoefficient, formatP2Score, formatVnd, readNumericExtra } from "../utils/b2Formatters";

function comparison(value: string, current: string) {
  const changed = value !== current;
  return (
    <div className={`rounded-md px-2 py-1 tabular-nums ${changed ? "bg-orange-subtle" : ""}`}>
      <div className="font-semibold text-primary">{value}</div>
      <div className={`text-xs ${changed ? "text-orange-vivid" : "text-secondary"}`}>
        Hiện tại: {current}
      </div>
    </div>
  );
}

function amountColumn(
  key: keyof B2MonthExtraData & string,
  header: string,
  width: number,
  format = formatVnd,
): TableColumn<B2ImportPreviewRow> {
  return {
    key, header, width: pixel(width), align: "end", headerIcon: false,
    renderCell: (row) => comparison(
      format(readNumericExtra(row.extraData, key)),
      format(readNumericExtra(row.currentExtraData, key)),
    ),
  };
}

function resultCell(row: B2ImportPreviewRow) {
  if (row.isValid) {
    return <TagBadge tone={row.hasChanges ? "blue" : "green"} label={row.hasChanges ? "Có thay đổi" : "Hợp lệ"} />;
  }
  if (!row.errors.length) return <TagBadge tone="red" label="Lỗi" />;
  if (row.errors.length === 1) return <span className="whitespace-normal text-xs text-red-vivid">{row.errors[0]}</span>;
  return (
    <details className="whitespace-normal text-xs leading-relaxed">
      <summary className="cursor-pointer font-semibold text-red-vivid">
        {row.errors.length} lỗi · {row.errors[0]}
      </summary>
      <ul className="list-disc pl-4 text-primary">
        {row.errors.slice(1).map((error, index) => <li key={index}>{error}</li>)}
      </ul>
    </details>
  );
}

export function buildImportColumns(year: number): TableColumn<B2ImportPreviewRow>[] {
  return [
    {
      key: "employeeName", header: "Họ và tên", width: pixel(202),
      renderCell: (row) => (
        <div className="whitespace-normal">
          <div className="font-semibold text-primary">{row.employeeName || "—"}</div>
          <span className="text-xs text-secondary">
            {row.importMonth ? `T${row.importMonth}/${year} · ` : ""}Dòng {row.rowNumber}
          </span>
        </div>
      ),
    },
    { key: "systemCode", header: "Mã NV", width: pixel(128), renderCell: (row) => row.systemCode || "—" },
    { key: "year", header: "Năm", width: pixel(76), headerIcon: false, renderCell: () => year },
    {
      key: "importMonth", header: "Tháng", width: pixel(86), headerIcon: false,
      renderCell: (row) => row.importMonth ? `T${row.importMonth}` : "—",
    },
    {
      key: "evaluationPeriodStatus", header: "Kỳ đánh giá", width: pixel(152),
      renderCell: (row) => row.evaluationPeriodStatus || "—",
    },
    { key: "result", header: "Trạng thái", width: pixel(255), renderCell: resultCell },
    {
      key: "companyCode", header: "Mã công ty", width: pixel(148),
      renderCell: (row) => <CompanyChip companyCode={row.companyCode} companyName={row.companyName} />,
    },
    {
      key: "departmentName", header: "Phòng ban", width: pixel(184),
      renderCell: (row) => <span className="whitespace-normal">{row.departmentName || "—"}</span>,
    },
    {
      key: "jobTitle", header: "Chức danh", width: pixel(188),
      renderCell: (row) => <span className="whitespace-normal">{row.jobTitle || "—"}</span>,
    },
    amountColumn("total_contract_income", "Tổng thu nhập HĐLĐ", 208),
    amountColumn("p2_base_monthly_bonus", "P2 mục tiêu", 178),
    {
      key: "score", header: "Điểm số", width: pixel(140), align: "end",
      renderCell: (row) => {
        const index = (row.importMonth ?? 0) - 1;
        const score = row.monthValues[index]?.trim();
        const numericScore = score ? Number(score.replace(",", ".")) : readNumericExtra(row.extraData, "p2_score");
        return comparison(
          Number.isNaN(numericScore) ? score || "—" : formatP2Score(numericScore),
          formatP2Score(row.currentMonthValues[index] ?? readNumericExtra(row.currentExtraData, "p2_score")),
        );
      },
    },
    {
      key: "p2_coefficient", header: "Hệ số thưởng NL", width: pixel(164), align: "end", headerIcon: false,
      renderCell: (row) => comparison(
        formatCoefficient(row.extraData.p2_coefficient),
        formatCoefficient(row.currentExtraData.p2_coefficient),
      ),
    },
    amountColumn("standard_working_days", "Ngày công chuẩn (Nqđ)", 216, formatP2Score),
    amountColumn("bonus_working_days", "Ngày công tính thưởng (Ntt)", 254, formatP2Score),
    amountColumn("p2_proposed_amount", "Số tiền thưởng", 180),
    {
      key: "note", header: "Ghi chú", width: pixel(230),
      renderCell: (row) => (
        <div className="whitespace-pre-wrap break-words">
          {comparison(row.note || "—", row.currentNote || "—")}
        </div>
      ),
    },
  ];
}
