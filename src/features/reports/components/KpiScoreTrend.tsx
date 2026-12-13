import { useId } from "react";
import type { KpiReportDetail } from "@/features/reports/types";
import { formatScore } from "@/features/reports/utils";

export function KpiScoreTrend({ periods, scores }: Pick<KpiReportDetail, "periods" | "scores">) {
  const fillId = useId();
  const last = periods.length - 1;
  const values = scores.slice(0, periods.length);

  // Giữ một khoảng tối thiểu để chênh lệch rất nhỏ không chiếm toàn bộ chiều cao.
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(5, max - min);
  const middle = (min + max) / 2;
  const points = values.map((value, index) => ({
    x: (index / last) * 100,
    y: 50 - ((value - middle) / range) * 80,
  }));
  const line = points.map(({ x, y }) => `${x},${y}`).join(" ");
  const middleIndex = Math.floor(last / 2);

  return (
    <div className="relative z-10 mx-8 mb-6 mt-5 h-16 min-w-0" aria-hidden="true">
      <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity="0.32" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M0 50H100 M0 100H100" fill="none" stroke="currentColor" strokeOpacity="0.24" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />
        <polygon points={`0,100 ${line} 100,100`} fill={`url(#${fillId})`} />
        <polyline points={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {points.map(({ x, y }, index) => {
        const anchor = index === 0 || index === last || index === middleIndex;
        if (!anchor && last > 16) return null;
        const labelClass = anchor ? "" : last > 4 ? "hidden" : "hidden sm:block";
        return (
          <div
            key={index}
            className="absolute inset-y-0 w-0 text-center text-[12px] tabular-nums"
            style={{ left: `${x}%` }}
          >
            <span
              className="absolute left-0 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-current bg-[var(--shell-wedge-mid)]"
              style={{ top: `${y}%` }}
            >
              <span className={`absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 font-bold ${labelClass}`}>
                {formatScore(values[index])}
              </span>
            </span>
            <span className={`absolute left-0 top-full mt-1 w-[5.5em] -translate-x-1/2 truncate font-medium opacity-90 ${labelClass}`}>
              {periods[index]}
            </span>
          </div>
        );
      })}
    </div>
  );
}
