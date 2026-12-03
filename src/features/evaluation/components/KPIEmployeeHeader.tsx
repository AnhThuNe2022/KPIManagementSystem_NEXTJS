import { PersonIcon } from "@radix-ui/react-icons";

type Props = {
  employeeCode?: string | null;
  employeeName?: string | null;
  positionName?: string | null;
  managerName?: string | null;
  managerCode?: string | null;
  managerPosition?: string | null;
};

function Info({ label, value, className = "" }: { label: string; value?: string | null; className?: string }) {
  return <div className={className}>
    <dt className="text-[11px] font-semibold uppercase tracking-[.14em] text-[rgb(var(--color-muted))]">{label}</dt>
    <dd className="mt-1 break-words text-sm font-medium text-[rgb(var(--color-text))]">{value?.trim() || "Chưa cập nhật"}</dd>
  </div>;
}

export function KPIEmployeeHeader({ employeeCode, employeeName, positionName, managerName, managerCode, managerPosition }: Props) {
  const initials = employeeName?.trim().split(/\s+/).slice(-2).map((part) => part[0]).join("").toLocaleUpperCase("vi") || "NV";
  return <section aria-label="Thông tin nhân viên" className="overflow-hidden rounded-2xl border border-[rgb(var(--color-border))] bg-[rgb(var(--color-surface))] shadow-[var(--shadow-card)]">
    <div className="h-1 bg-gradient-to-r from-[rgb(var(--color-brand))] via-[rgb(var(--color-brand)/.55)] to-transparent" />
    <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center">
      <div className="flex min-w-0 items-center gap-4">
        <div aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[rgb(var(--color-brand)/.1)] text-[rgb(var(--color-brand))] ring-1 ring-inset ring-[rgb(var(--color-brand)/.15)]">
          {initials === "NV" ? <PersonIcon className="h-7 w-7" /> : <span className="text-lg font-bold">{initials}</span>}
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[.16em] text-[rgb(var(--color-brand))]">Nhân viên được đánh giá</p>
          <h2 className="mt-1 truncate text-xl font-bold tracking-tight text-[rgb(var(--color-text))]">{employeeName?.trim() || "Chưa có tên nhân viên"}</h2>
          <p className="mt-1 truncate text-sm text-[rgb(var(--color-muted))]">{positionName?.trim() || "Chưa cập nhật chức danh"}</p>
        </div>
      </div>
      <dl className="grid gap-x-5 gap-y-4 border-t border-[rgb(var(--color-border))] pt-4 sm:grid-cols-2 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
        <Info label="Mã nhân viên" value={employeeCode} />
        <Info label="Quản lý trực tiếp" value={managerName} />
        <Info label="Mã quản lý" value={managerCode} />
        <Info label="Chức danh quản lý" value={managerPosition} />
      </dl>
    </div>
  </section>;
}
