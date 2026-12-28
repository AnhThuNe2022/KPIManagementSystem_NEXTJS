import type { ComponentType } from "react";
import * as RadixIcons from "@radix-ui/react-icons";
import {
  Activity,
  Award,
  BarChart3,
  Briefcase,
  Building2,
  Calculator,
  Calendar,
  CalendarRange,
  CheckCircle2,
  Clock,
  Compass,
  Cpu,
  FileText,
  Gauge,
  HardHat,
  Hash,
  HeartHandshake,
  IdCard,
  Layers,
  Mail,
  MessageSquareText,
  RotateCw,
  ShieldCheck,
  Star,
  Tag,
  TrendingUp,
  Truck,
  Unlock,
  UserCheck,
  Users,
  icons as LucideIconMap,
  type LucideIcon,
} from "lucide-react";
import { normalizeVietnamese } from "@/lib/format/formatters";

export const reportIcons = {
  detail: BarChart3,
  period: Calendar,
} as const;

export type MenuIconSource = "radix" | "lucide";
export type MenuIconComponent = ComponentType<{ className?: string; width?: number; height?: number }>;
export type RadixIconComponent = MenuIconComponent;

const RADIX_ICON_RECORD = RadixIcons as unknown as Record<string, unknown>;
const LUCIDE_ICON_RECORD = LucideIconMap as unknown as Record<string, unknown>;

function isReactIconComponent(value: unknown): value is MenuIconComponent {
  if (typeof value === "function") return true;
  return typeof value === "object" && value !== null && "$$typeof" in value;
}

export const RADIX_MENU_ICON_NAMES: string[] = Object.keys(RADIX_ICON_RECORD)
  .filter((name) => name.endsWith("Icon") && isReactIconComponent(RADIX_ICON_RECORD[name]))
  .sort();

export const LUCIDE_MENU_ICON_NAMES: string[] = Object.keys(LUCIDE_ICON_RECORD)
  .filter((name) => isReactIconComponent(LUCIDE_ICON_RECORD[name]))
  .sort();

/** Combined menu icon catalog: Lucide Icons + Radix Icons (zero name overlap). */
export const AVAILABLE_MENU_ICON_NAMES: string[] = [
  ...LUCIDE_MENU_ICON_NAMES,
  ...RADIX_MENU_ICON_NAMES,
];

export function getMenuIconSource(iconName: string | null | undefined): MenuIconSource | null {
  const key = iconName?.trim();
  if (!key) return null;
  if (
    key.endsWith("Icon") &&
    Object.prototype.hasOwnProperty.call(RADIX_ICON_RECORD, key) &&
    isReactIconComponent(RADIX_ICON_RECORD[key])
  ) {
    return "radix";
  }
  if (
    Object.prototype.hasOwnProperty.call(LUCIDE_ICON_RECORD, key) &&
    isReactIconComponent(LUCIDE_ICON_RECORD[key])
  ) {
    return "lucide";
  }
  return null;
}

export function resolveMenuIcon(iconName: string | null | undefined): MenuIconComponent {
  const source = getMenuIconSource(iconName);
  const key = iconName?.trim();
  if (source === "radix" && key) {
    return RADIX_ICON_RECORD[key] as MenuIconComponent;
  }
  if (source === "lucide" && key) {
    return LUCIDE_ICON_RECORD[key] as MenuIconComponent;
  }
  return RadixIcons.DotFilledIcon as unknown as MenuIconComponent;
}

export function isSupportedMenuIcon(iconName: string | null | undefined): boolean {
  if (!iconName?.trim()) return true;
  return getMenuIconSource(iconName) !== null;
}

interface IconRule {
  keywords: string[];
  icon: LucideIcon;
}

/**
 * SINGLE SOURCE OF TRUTH for Department semantic icons (fixes legacy diacritic bug "kiem soát").
 */
const DEPARTMENT_ICON_RULES: IconRule[] = [
  { keywords: ["cong nghe", "cntt", "chuyen doi so", "phan mem", "it"], icon: Cpu },
  { keywords: ["nhan su", "dao tao", "hr"], icon: Users },
  { keywords: ["tai chinh", "ke toan", "ngan sach"], icon: Calculator },
  { keywords: ["kiem soat", "chat luong", "qa", "qc", "an toan", "phap che"], icon: ShieldCheck },
  { keywords: ["van hanh", "ham", "giao thong", "van tai"], icon: Truck },
  { keywords: ["ky thuat", "thi cong", "cong truong", "hien truong", "du an"], icon: HardHat },
  { keywords: ["hanh chinh", "van phong", "doi ngoai", "truyen thong"], icon: Briefcase },
  { keywords: ["khach hang", "dich vu", "hop tac"], icon: HeartHandshake },
  { keywords: ["cong ty", "tap doan", "chi nhanh"], icon: Building2 },
];

export function resolveDepartmentIcon(name: string | null | undefined): LucideIcon {
  const normalized = normalizeVietnamese(name);
  if (!normalized) return Layers;
  for (const rule of DEPARTMENT_ICON_RULES) {
    if (rule.keywords.some((kw) => normalized.includes(kw))) {
      return rule.icon;
    }
  }
  return Layers;
}

/**
 * SINGLE SOURCE OF TRUTH for Table Column Header Icons across ALL DataTables.
 * Edit an icon here once to update every matching table column across all screens.
 * Note: trailing `actions` ("Thao tác") columns intentionally stay icon-free in DataTable.
 */
const TABLE_HEADER_KEY_ICON_MAP: Record<string, LucideIcon> = {
  employeeCode: IdCard,
  systemsCode: IdCard,
  email: Mail,
  recipients: Mail,
  code: Hash,
  rowNumber: Hash,
  evaluationCount: Hash,
  manager: UserCheck,
  employee: Users,
  employeeName: Users,
  user: Users,
  userName: Users,
  company: Building2,
  companyCode: Building2,
  companyDept: Building2,
  org: Building2,
  scopeTarget: Building2,
  department: Layers,
  condition: ShieldCheck,
  scopeType: Compass,
  period: Calendar,
  periodLabel: Calendar,
  periodTemplate: Calendar,
  periodType: Calendar,
  time: Calendar,
  dateRange: CalendarRange,
  startDate: CalendarRange,
  endDate: CalendarRange,
  submitDate: Clock,
  submittedDate: Clock,
  approvedDate: Clock,
  template: FileText,
  templateName: FileText,
  job: Cpu,
  jobType: Tag,
  jobPosition: Briefcase,
  jobPositionName: Briefcase,
  jobTitle: Briefcase,
  type: Tag,
  scores: Star,
  selfScore: Star,
  completion: Gauge,
  difference: TrendingUp,
  band: Award,
  totalEval: BarChart3,
  statusPeriod: Unlock,
  isActive: Activity,
  status: Activity,
  retryCount: RotateCw,
  note: MessageSquareText,
  noteVerticalManager: MessageSquareText,
  description: MessageSquareText,
};

const TABLE_HEADER_LABEL_RULES: IconRule[] = [
  { keywords: ["ma nv", "ma nhan vien", "ma ht"], icon: IdCard },
  { keywords: ["nguoi nhan email", "email"], icon: Mail },
  { keywords: ["cong ty", "don vi"], icon: Building2 },
  { keywords: ["phong ban"], icon: Layers },
  { keywords: ["ma ky", "ma "], icon: Hash },
  { keywords: ["quan ly", "nguoi duyet"], icon: UserCheck },
  { keywords: ["ho va ten", "nhan vien", "nhan su"], icon: Users },
  { keywords: ["dieu kien"], icon: ShieldCheck },
  { keywords: ["pham vi"], icon: Compass },
  { keywords: ["ngay bat dau", "ngay ket thuc", "thoi han"], icon: CalendarRange },
  { keywords: ["ngay nop", "ngay gui", "ngay xu ly", "ngay duyet"], icon: Clock },
  { keywords: ["ky danh gia", "loai ky", "thoi gian", "ky &"], icon: Calendar },
  { keywords: ["bieu mau", "ten ban danh gia"], icon: FileText },
  { keywords: ["chuc danh", "chuc vu", "vi tri"], icon: Briefcase },
  { keywords: ["so voi tb"], icon: TrendingUp },
  { keywords: ["ty le", "r%"], icon: Gauge },
  { keywords: ["diem"], icon: Star },
  { keywords: ["xep loai", "band"], icon: Award },
  { keywords: ["tong ho so", "tong cong"], icon: BarChart3 },
  { keywords: ["trang thai mo"], icon: Unlock },
  { keywords: ["trang thai", "kich hoat", "isactive"], icon: Activity },
  { keywords: ["ket qua"], icon: CheckCircle2 },
  { keywords: ["thu lai"], icon: RotateCw },
  { keywords: ["tac vu"], icon: Cpu },
  { keywords: ["y kien", "nhan xet", "mo ta", "ghi chu"], icon: MessageSquareText },
  { keywords: ["loai"], icon: Tag },
];

export function resolveTableHeaderIcon(
  columnKey?: string | null,
  headerLabel?: string | null,
): LucideIcon | null {
  if (columnKey && columnKey in TABLE_HEADER_KEY_ICON_MAP) {
    return TABLE_HEADER_KEY_ICON_MAP[columnKey];
  }
  const normalized = normalizeVietnamese(headerLabel);
  if (normalized) {
    for (const rule of TABLE_HEADER_LABEL_RULES) {
      if (rule.keywords.some((kw) => normalized.includes(kw))) {
        return rule.icon;
      }
    }
  }
  return null;
}
