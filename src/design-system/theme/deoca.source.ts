import { defineTheme, type TokenValue } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";

/**
 * =============================================================================
 * NGUỒN GỐC DUY NHẤT (SINGLE SOURCE OF TRUTH) CHO TOÀN BỘ GIAO DIỆN ĐÈO CẢ
 * =============================================================================
 * - Chứa toàn bộ màu sắc, font chữ, cỡ chữ, bo góc, tốc độ hiệu ứng (Sáng & Tối).
 * - QUY TẮC BẮT BUỘC: KHÔNG sửa tay các file sinh tự động (deoca.css / deoca.js / deoca.d.ts).
 *   Mỗi khi sửa file này, chạy lại: `npm run theme:build`
 * - Quy ước mảng 2 màu: ["Màu_Chế_Độ_Sáng", "Màu_Chế_Độ_Tối"].
 * - Tuyệt đối không dùng CSS đổi màu logo gốc (deoca-group.svg, deoca-icon.svg, bgls.svg, tlmt.svg).
 */
export const DEOCA_PALETTE = {
  // Màu đỏ thương hiệu chính + 4 mức sắc độ nhạt (80%, 60%, 40%, 20%) và đỏ đậm
  red: {
    base: "#ED1C24", // Pantone 485 C
    tint80: "#F14950",
    tint60: "#F4777C",
    tint40: "#F8A4A7",
    tint20: "#FBD2D3",
    dark: "#BE1E2D",
  },
  blue: {
    base: "#2E3192", // Pantone 7687 C
    tint80: "#585AA8",
    tint60: "#8283BE",
    tint40: "#ABACD3",
    tint20: "#D5D6E9",
    navy: "#262262",
    sky: "#3D71B8",
    skyLight: "#AEC5E7",
  },
  warm: {
    orange: "#F58233",
    gold: "#FDBA4D",
    cream: "#FFFDE9",
  },
  neutral: {
    charcoal: "#363639",
    plumDark: "#5A515A",
    plumMuted: "#8E8189",
    beigeLight: "#CCC2C0",
    coolLight: "#CAD5DA",
  },
} as const;

const deocaLocalTokens: Record<string, TokenValue> = {
  // Biến màu thương hiệu nội bộ (--deoca-*) dùng trong globals.css
  "--deoca-red": DEOCA_PALETTE.red.base,
  "--deoca-red-80": DEOCA_PALETTE.red.tint80,
  "--deoca-red-60": DEOCA_PALETTE.red.tint60,
  "--deoca-red-40": DEOCA_PALETTE.red.tint40,
  "--deoca-red-20": DEOCA_PALETTE.red.tint20,
  "--deoca-red-dark": DEOCA_PALETTE.red.dark,

  "--deoca-blue": DEOCA_PALETTE.blue.base,
  "--deoca-blue-80": DEOCA_PALETTE.blue.tint80,
  "--deoca-blue-60": DEOCA_PALETTE.blue.tint60,
  "--deoca-blue-40": DEOCA_PALETTE.blue.tint40,
  "--deoca-blue-20": DEOCA_PALETTE.blue.tint20,
  "--deoca-navy": DEOCA_PALETTE.blue.navy,
  "--deoca-sky": DEOCA_PALETTE.blue.sky,
  "--deoca-sky-light": DEOCA_PALETTE.blue.skyLight,

  "--deoca-orange": DEOCA_PALETTE.warm.orange,
  "--deoca-gold": DEOCA_PALETTE.warm.gold,
  "--deoca-cream": [DEOCA_PALETTE.warm.cream, "#29251C"],

  "--deoca-charcoal": DEOCA_PALETTE.neutral.charcoal,
  "--deoca-plum-dark": DEOCA_PALETTE.neutral.plumDark,
  "--deoca-plum-muted": DEOCA_PALETTE.neutral.plumMuted,
  "--deoca-beige": DEOCA_PALETTE.neutral.beigeLight,
  "--deoca-cool-gray": DEOCA_PALETTE.neutral.coolLight,

  // Khung ứng dụng Executive Shell (Thanh Header vát chéo, Sidebar rãnh lõm & Thanh Dock đáy kính mờ)
  "--shell-header-height": "76px",
  "--shell-paper": ["#FFFFFF", "#15192B"],
  "--shell-well": ["#EAEFF7", "#0D1020"],
  "--shell-wedge-start": [DEOCA_PALETTE.blue.navy, "#1A1E54"],
  "--shell-wedge-mid": [DEOCA_PALETTE.blue.base, "#25297A"],
  "--shell-wedge-end": [DEOCA_PALETTE.blue.sky, "#2F4F92"],
  "--shell-stripe-red": [DEOCA_PALETTE.red.base, DEOCA_PALETTE.red.tint80],
  "--shell-stripe-red-bright": [DEOCA_PALETTE.red.tint80, DEOCA_PALETTE.red.tint60],
  "--shell-brand-subtitle": [DEOCA_PALETTE.blue.skyLight, DEOCA_PALETTE.blue.skyLight],
  "--shell-on-wedge": ["#FFFFFF", "#FFFFFF"],
  "--shell-logo-bg": ["#FFFFFF", "#FFFFFF"],
  "--shell-sidebar-bg": ["#FFFFFF", "#15192B"],
  "--shell-sidebar-ink": [DEOCA_PALETTE.neutral.plumDark, "#B9C6E0"],
  "--shell-sidebar-strong": [DEOCA_PALETTE.blue.navy, "#F1F5FF"],
  "--shell-sidebar-muted": [DEOCA_PALETTE.neutral.plumMuted, "#8B9AB8"],
  "--shell-sidebar-line": ["#E4EAF5", "#272F4B"],
  "--shell-sidebar-edge": ["rgba(46, 49, 146, 0.14)", "rgba(174, 197, 231, 0.14)"],
  "--shell-shadow-strong": ["rgba(38, 34, 98, 0.08)", "rgba(0, 0, 0, 0.34)"],
  "--shell-shadow-soft": ["rgba(38, 34, 98, 0.04)", "rgba(0, 0, 0, 0.18)"],
  "--shell-bevel-light": ["rgba(255, 255, 255, 0.85)", "rgba(174, 197, 231, 0.08)"],
  "--shell-bevel-shadow": ["rgba(38, 34, 98, 0.07)", "rgba(0, 0, 0, 0.26)"],
  "--shell-hover-wash": ["rgba(46, 49, 146, 0.08)", "rgba(174, 197, 231, 0.10)"],
  "--shell-active-wash": ["rgba(46, 49, 146, 0.13)", "rgba(174, 197, 231, 0.16)"],
  "--shell-dock-border": ["rgba(255, 255, 255, 0.80)", "rgba(174, 197, 231, 0.18)"],
  "--shell-dock-surface": ["rgba(255, 255, 255, 0.72)", "rgba(21, 25, 43, 0.74)"],
  "--shell-dock-tint": ["rgba(235, 241, 255, 0.56)", "rgba(14, 17, 32, 0.68)"],
  "--shell-spark-red": [DEOCA_PALETTE.red.base, DEOCA_PALETTE.red.tint60],
  "--shell-spark-blue": [DEOCA_PALETTE.blue.base, DEOCA_PALETTE.blue.skyLight],

  // Bề mặt Sidebar màu xanh thương hiệu Đèo Cả (#262262 -> #2E3192 -> #243380; sâu dịu hơn ở Chế độ Tối)
  "--sidebar-brand-start": [DEOCA_PALETTE.blue.navy, "#171B4D"],
  "--sidebar-brand-mid": [DEOCA_PALETTE.blue.base, "#1F246E"],
  "--sidebar-brand-end": ["#243380", "#141945"],
  "--sidebar-brand-glow": ["rgba(61, 113, 184, 0.34)", "rgba(61, 113, 184, 0.24)"],
  "--sidebar-on-brand": ["#FFFFFF", "#F8FAFF"],
  "--sidebar-on-brand-soft": ["rgba(255, 255, 255, 0.88)", "rgba(230, 238, 255, 0.86)"],
  "--sidebar-on-brand-muted": ["rgba(218, 229, 255, 0.78)", "rgba(174, 197, 231, 0.74)"],
  "--sidebar-on-brand-line": ["rgba(255, 255, 255, 0.18)", "rgba(174, 197, 231, 0.18)"],
  "--sidebar-on-brand-edge": ["rgba(255, 255, 255, 0.24)", "rgba(174, 197, 231, 0.20)"],
  "--sidebar-on-brand-hover": ["rgba(255, 255, 255, 0.13)", "rgba(174, 197, 231, 0.14)"],
  "--sidebar-on-brand-active": ["rgba(255, 255, 255, 0.20)", "rgba(174, 197, 231, 0.22)"],
  "--sidebar-on-brand-input": ["rgba(18, 19, 64, 0.30)", "rgba(10, 13, 36, 0.44)"],
  "--sidebar-on-brand-input-focus": ["rgba(18, 19, 64, 0.48)", "rgba(10, 13, 36, 0.64)"],
  "--sidebar-cutout-edge": ["rgba(255, 255, 255, 0.22)", "rgba(174, 197, 231, 0.18)"],

  // Màu bảng dữ liệu, dòng đã tick chọn, thẻ kỳ đánh giá, đồng hồ, ô nhân sự, điểm số & pill công ty
  "--vibrant-table-head-start": ["#F7F9FE", "#1A2036"],
  "--vibrant-table-head-end": ["#EEF2FB", "#151A2C"],
  "--vibrant-row-selected-bg": ["rgba(46, 49, 146, 0.065)", "rgba(122, 134, 236, 0.14)"],
  "--vibrant-period-bg": ["rgba(37, 99, 235, 0.09)", "rgba(96, 165, 250, 0.16)"],
  "--vibrant-period-border": ["rgba(37, 99, 235, 0.22)", "rgba(96, 165, 250, 0.30)"],
  "--vibrant-period-ink": ["#1D4ED8", "#93C5FD"],
  "--vibrant-clock-ink": ["#D97706", "#FBBF24"],
  "--vibrant-identity-bg": ["rgba(46, 49, 146, 0.09)", "rgba(122, 134, 236, 0.18)"],
  "--vibrant-identity-border": ["rgba(46, 49, 146, 0.18)", "rgba(174, 197, 231, 0.24)"],
  "--vibrant-identity-ink": ["#2E3192", "#AEC5E7"],
  "--vibrant-score-ink": ["#1E2464", "#F4F7FF"],
  "--vibrant-company-pill-bg": ["#F4F6FC", "#1F2640"],
  "--vibrant-company-pill-border": ["#D4DCEB", "#364063"],

  // 8 tông màu Thẻ trạng thái Ribbon vát mũi tên (-bg: nền, -border: viền, -ink: chữ, -dot: chấm tròn)
  "--ribbon-blue-bg": ["#EAF0FF", "rgba(59, 130, 246, 0.20)"],
  "--ribbon-blue-border": ["#B9CEFF", "rgba(96, 165, 250, 0.42)"],
  "--ribbon-blue-ink": ["#1D4ED8", "#93C5FD"],
  "--ribbon-blue-dot": ["#2563EB", "#60A5FA"],

  "--ribbon-green-bg": ["#E5F8EF", "rgba(16, 185, 129, 0.20)"],
  "--ribbon-green-border": ["#A7E9C8", "rgba(52, 211, 153, 0.42)"],
  "--ribbon-green-ink": ["#047857", "#6EE7B7"],
  "--ribbon-green-dot": ["#10B981", "#34D399"],

  "--ribbon-orange-bg": ["#FFF2E2", "rgba(245, 130, 51, 0.22)"],
  "--ribbon-orange-border": ["#FCD2A2", "rgba(251, 146, 60, 0.44)"],
  "--ribbon-orange-ink": ["#B45309", "#FDBA74"],
  "--ribbon-orange-dot": ["#F58233", "#FB923C"],

  "--ribbon-purple-bg": ["#E6F4FE", "rgba(14, 165, 233, 0.20)"],
  "--ribbon-purple-border": ["#A7D8FA", "rgba(56, 189, 248, 0.44)"],
  "--ribbon-purple-ink": ["#0369A1", "#7DD3FC"],
  "--ribbon-purple-dot": ["#0284C7", "#38BDF8"],

  "--ribbon-red-bg": ["#FEEBEC", "rgba(237, 28, 36, 0.22)"],
  "--ribbon-red-border": ["#FBBEC2", "rgba(248, 113, 113, 0.44)"],
  "--ribbon-red-ink": ["#BE123C", "#FCA5A5"],
  "--ribbon-red-dot": ["#ED1C24", "#F87171"],

  "--ribbon-teal-bg": ["#E6FAF7", "rgba(20, 184, 166, 0.20)"],
  "--ribbon-teal-border": ["#A7EAE0", "rgba(45, 212, 191, 0.42)"],
  "--ribbon-teal-ink": ["#0F766E", "#5EEAD4"],
  "--ribbon-teal-dot": ["#0D9488", "#2DD4BF"],

  "--ribbon-cyan-bg": ["#E6F7FE", "rgba(14, 165, 233, 0.20)"],
  "--ribbon-cyan-border": ["#A8E1FA", "rgba(56, 189, 248, 0.42)"],
  "--ribbon-cyan-ink": ["#0369A1", "#7DD3FC"],
  "--ribbon-cyan-dot": ["#0284C7", "#38BDF8"],

  "--ribbon-neutral-bg": ["#F1F4F9", "rgba(148, 163, 184, 0.18)"],
  "--ribbon-neutral-border": ["#D5DCE8", "rgba(148, 163, 184, 0.34)"],
  "--ribbon-neutral-ink": ["#475569", "#CBD5E1"],
  "--ribbon-neutral-dot": ["#64748B", "#94A3B8"],

  // 6 tông màu Banner đầu trang <PageHeader> (Tổng quan, Đánh giá, Tổng hợp, Tổ chức, Quản trị, Cá nhân)
  "--art-dashboard-start": ["#262262", "#3B44B8"],
  "--art-dashboard-end": ["#3D71B8", "#2563EB"],
  "--art-dashboard-accent": ["#ED1C24", "#F4777C"],
  "--art-dashboard-glow": ["rgba(46, 49, 146, 0.26)", "rgba(96, 165, 250, 0.34)"],
  "--art-dashboard-ink": [DEOCA_PALETTE.blue.navy, DEOCA_PALETTE.blue.skyLight],

  "--art-evaluation-start": ["#2E3192", "#4F46E5"],
  "--art-evaluation-end": ["#3B82F6", "#60A5FA"],
  "--art-evaluation-accent": ["#6366F1", "#A5B4FC"],
  "--art-evaluation-glow": ["rgba(59, 130, 246, 0.28)", "rgba(99, 102, 241, 0.36)"],
  "--art-evaluation-ink": ["#1D4ED8", "#93C5FD"],

  "--art-summary-start": ["#047857", "#059669"],
  "--art-summary-end": ["#0EA5E9", "#14B8A6"],
  "--art-summary-accent": ["#10B981", "#34D399"],
  "--art-summary-glow": ["rgba(16, 185, 129, 0.26)", "rgba(20, 184, 166, 0.36)"],
  "--art-summary-ink": ["#065F46", "#6EE7B7"],

  "--art-organization-start": ["#EA580C", "#F58233"],
  "--art-organization-end": ["#F59E0B", "#FBBF24"],
  "--art-organization-accent": ["#F58233", "#FDBA4D"],
  "--art-organization-glow": ["rgba(245, 130, 51, 0.28)", "rgba(251, 191, 36, 0.34)"],
  "--art-organization-ink": ["#9A3412", "#FDBA74"],

  "--art-admin-start": ["#1E3A8A", "#1D4ED8"],
  "--art-admin-end": ["#0284C7", "#0EA5E9"],
  "--art-admin-accent": ["#0284C7", "#38BDF8"],
  "--art-admin-glow": ["rgba(2, 132, 199, 0.26)", "rgba(56, 189, 248, 0.34)"],
  "--art-admin-ink": ["#1E3A8A", "#93C5FD"],

  "--art-personal-start": ["#0284C7", "#0EA5E9"],
  "--art-personal-end": ["#38BDF8", "#6366F1"],
  "--art-personal-accent": ["#0EA5E9", "#7DD3FC"],
  "--art-personal-glow": ["rgba(14, 165, 233, 0.26)", "rgba(56, 189, 248, 0.34)"],
  "--art-personal-ink": ["#0369A1", "#7DD3FC"],

  // 5 tông màu Gradient cho Thẻ chỉ số KPI (<MetricStrip> / .ds-metric-card)
  "--metric-blue-start": ["#2E3192", "#4338CA"],
  "--metric-blue-end": ["#3B82F6", "#38BDF8"],
  "--metric-blue-glow": ["rgba(46, 49, 146, 0.28)", "rgba(59, 130, 246, 0.36)"],

  "--metric-green-start": ["#059669", "#10B981"],
  "--metric-green-end": ["#14B8A6", "#34D399"],
  "--metric-green-glow": ["rgba(16, 185, 129, 0.28)", "rgba(52, 211, 153, 0.36)"],

  "--metric-orange-start": ["#EA580C", "#F58233"],
  "--metric-orange-end": ["#F59E0B", "#FBBF24"],
  "--metric-orange-glow": ["rgba(245, 130, 51, 0.28)", "rgba(251, 191, 36, 0.36)"],

  "--metric-red-start": ["#BE1E2D", "#DC2626"],
  "--metric-red-end": ["#ED1C24", "#FB7185"],
  "--metric-red-glow": ["rgba(237, 28, 36, 0.28)", "rgba(248, 113, 113, 0.36)"],

  "--metric-neutral-start": ["#475569", "#64748B"],
  "--metric-neutral-end": ["#64748B", "#94A3B8"],
  "--metric-neutral-glow": ["rgba(71, 85, 105, 0.22)", "rgba(148, 163, 184, 0.28)"],

  // 6 cặp màu Gradient tự động cho Avatar chữ cái nhân viên (băm cố định theo tên)
  "--avatar-0-start": ["#262262", "#3B44B8"],
  "--avatar-0-end": ["#3D71B8", "#60A5FA"],
  "--avatar-1-start": ["#0F766E", "#0D9488"],
  "--avatar-1-end": ["#10B981", "#34D399"],
  "--avatar-2-start": ["#334155", "#475569"],
  "--avatar-2-end": ["#64748B", "#94A3B8"],
  "--avatar-3-start": ["#C2410C", "#EA580C"],
  "--avatar-3-end": ["#F58233", "#FBBF24"],
  "--avatar-4-start": ["#0369A1", "#0284C7"],
  "--avatar-4-end": ["#0EA5E9", "#38BDF8"],
  "--avatar-5-start": ["#BE123C", "#E11D48"],
  "--avatar-5-end": ["#F43F5E", "#FB7185"],

  // Bảng màu Trang Đăng nhập & Đặt lại mật khẩu (Kính mờ trên giấy dó Sáng / Đêm chàm xanh Đèo Cả Tối) & Canvas 2D
  "--auth-paper": ["#F5EFE3", "#121E3E"],
  "--auth-paper-deep": ["#ECE4D3", "#0B142C"],
  "--auth-glass-start": ["rgba(255, 253, 249, 0.80)", "rgba(30, 46, 88, 0.58)"],
  "--auth-glass-end": ["rgba(250, 245, 234, 0.58)", "rgba(16, 27, 58, 0.44)"],
  "--auth-glass-border": ["rgba(196, 186, 166, 0.42)", "rgba(174, 197, 231, 0.22)"],
  "--auth-glass-bevel": ["rgba(255, 255, 255, 0.94)", "rgba(218, 232, 255, 0.14)"],
  "--auth-glass-shadow": ["rgba(34, 28, 20, 0.12)", "rgba(3, 7, 20, 0.50)"],
  "--auth-pill-bg": ["rgba(245, 239, 227, 0.88)", "rgba(138, 174, 255, 0.12)"],
  "--auth-pill-border": ["rgba(182, 170, 148, 0.45)", "rgba(174, 197, 231, 0.24)"],
  "--auth-ink-navy": ["#181C32", "#F1F5FF"],
  "--auth-ink-heading": ["#1F2366", "#F5F8FF"],
  "--auth-ink-summary": ["#494C58", "#C4D0E8"],
  "--auth-ink-home": ["#323430", "#DCE6FA"],
  "--auth-ink-contact": ["#52535D", "#AEBCE0"],
  "--auth-ink-muted": ["#747269", "#8A9BC0"],
  "--auth-red": ["#D91E2A", "#F05A5E"],
  "--auth-blue": ["#2E3192", "#8AAEFF"],
  "--auth-submit-start": ["#252269", "#26348F"],
  "--auth-submit-end": ["#2E399C", "#3A56C8"],
  "--auth-submit-hover-start": ["#1E1C59", "#2E3FA8"],
  "--auth-submit-hover-end": ["#27318A", "#4866DC"],
  "--auth-submit-fg": ["#FFFFFF", "#FFFFFF"],
  "--auth-input-bg": ["rgba(255, 253, 248, 0.86)", "rgba(11, 20, 44, 0.62)"],
  "--auth-input-bg-focus": ["#FFFDF9", "rgba(14, 25, 54, 0.86)"],
  "--auth-input-border": ["rgba(176, 166, 146, 0.62)", "rgba(174, 197, 231, 0.22)"],
  "--auth-input-border-hover": ["rgba(142, 132, 114, 0.82)", "rgba(174, 197, 231, 0.42)"],
  "--auth-input-placeholder": ["#85837A", "#8694B5"],
  "--auth-rule": ["rgba(176, 166, 146, 0.42)", "rgba(174, 197, 231, 0.16)"],
  "--auth-separator": ["#B4AC9B", "#7B88A8"],
  "--auth-selection-bg": ["#D5D9FF", "rgba(138, 174, 255, 0.28)"],
  "--auth-dark-logo-bg": ["transparent", "#F5EFE3"],
  "--auth-dark-logo-border": ["transparent", "rgba(174, 197, 231, 0.28)"],
  "--auth-ambient-shadow": ["rgba(34, 28, 20, 0.08)", "rgba(4, 9, 24, 0.42)"],

  // Màu sân khấu minh họa giấy thủ công Canvas 2D trang Đăng nhập
  "--auth-drum-ring-1": "#C4A466",
  "--auth-drum-ring-2": "#F9DF98",
  "--auth-drum-ring-3": "#B29660",
  "--auth-drum-ring-4": "#E7C984",
  "--auth-paper-under": "#F2EBDD",
  "--auth-cast-shadow": "#291409",
  "--auth-seam-fill": "rgba(31, 14, 5, 0.98)",
  "--auth-seam-shadow": "rgba(35, 15, 4, 0.43)",
  "--auth-fold-dark-a": "#291C0B",
  "--auth-fold-dark-b": "#321F0E",
  "--auth-fold-light-a": "#FFD79F",
  "--auth-fold-light-b": "#FFE7AD",
  "--auth-cord-outline": "rgba(27, 17, 17, 0.5)",
  "--auth-cord-default": "#F0D6A5",
  "--auth-cord-lantern": "#CE9B6D",
  "--auth-cord-control": "#EAD6AA",
  "--auth-halo-core": "#FFB53C",
  "--auth-halo-edge": "rgba(255, 182, 78, 0)",
  "--auth-floor-shadow": "#3B190F",
  "--auth-puppet-shadow": "rgba(19, 10, 26, 0.278)",
  "--auth-moon-rim": "#EDB756",
  "--auth-star-fill": "#FFDFA5",
  "--auth-corner-shadow": "rgba(24, 10, 7, 0.48)",
  "--auth-hole-fiber": "#EADAB4",

  // Bảng 8 màu chuỗi dữ liệu biểu đồ Thống kê KPI (/hr/statistical) & huy hiệu xếp hạng Top 3
  "--chart-series-0": ["#2563EB", "#60A5FA"],
  "--chart-series-1": ["#06B6D4", "#22D3EE"],
  "--chart-series-2": ["#10B981", "#34D399"],
  "--chart-series-3": ["#E11D48", "#FB7185"],
  "--chart-series-4": ["#F59E0B", "#FBBF24"],
  "--chart-series-5": ["#0284C7", "#38BDF8"],
  "--chart-series-6": ["#14B8A6", "#2DD4BF"],
  "--chart-series-7": ["#F97316", "#FB923C"],
  "--chart-series-others": ["#94A3B8", "#64748B"],

  "--podium-gold-bg": ["#FEF3C7", "rgba(245, 158, 11, 0.22)"],
  "--podium-gold-border": ["#FCD34D", "rgba(251, 191, 36, 0.48)"],
  "--podium-gold-ink": ["#B45309", "#FDE68A"],
  "--podium-silver-bg": ["#F1F5F9", "rgba(148, 163, 184, 0.22)"],
  "--podium-silver-border": ["#CBD5E1", "rgba(203, 213, 225, 0.42)"],
  "--podium-silver-ink": ["#475569", "#E2E8F0"],
  "--podium-bronze-bg": ["#FFEDD5", "rgba(234, 88, 12, 0.22)"],
  "--podium-bronze-border": ["#FDBA74", "rgba(251, 146, 60, 0.46)"],
  "--podium-bronze-ink": ["#C2410C", "#FDBA74"],

  // Dashboard tiêu chuẩn (5I) — màu dữ liệu và trạng thái
  "--dash-jade": ["#318578", "#72C5B2"],
  "--dash-denim": ["#516EB0", "#94B1E7"],
  "--dash-ochre": ["#B57A38", "#E8B879"],
  "--dash-rose": ["#B65465", "#E599A4"],
  "--dash-plum": ["#0369A1", "#7DD3FC"],
  "--dash-slate": ["#78869D", "#9EAEC5"],

  // Dashboard Bảng xếp hạng KPI (5I) — thẻ kim loại Top 1–2–3
  "--dash-gold-top": ["#E5A50A", "#F5C451"],
  "--dash-gold-bg": ["rgba(254, 243, 199, 0.56)", "rgba(180, 126, 18, 0.18)"],
  "--dash-gold-bg-end": ["rgba(255, 253, 245, 0.96)", "rgba(26, 23, 16, 0.52)"],
  "--dash-gold-border": ["rgba(217, 155, 22, 0.36)", "rgba(245, 196, 81, 0.38)"],
  "--dash-gold-ink": ["#784B00", "#FDE08D"],
  "--dash-gold-pill": ["rgba(245, 184, 46, 0.18)", "rgba(245, 196, 81, 0.20)"],
  "--dash-gold-dot-ink": ["#1A1100", "#1A1100"],

  "--dash-silver-top": ["#8B9BB4", "#9FB2CC"],
  "--dash-silver-bg": ["rgba(232, 238, 247, 0.68)", "rgba(100, 116, 139, 0.18)"],
  "--dash-silver-bg-end": ["rgba(250, 251, 253, 0.96)", "rgba(22, 27, 42, 0.52)"],
  "--dash-silver-border": ["rgba(148, 163, 184, 0.38)", "rgba(148, 163, 184, 0.32)"],
  "--dash-silver-ink": ["#475569", "#CBD5E1"],
  "--dash-silver-pill": ["rgba(148, 163, 184, 0.18)", "rgba(148, 163, 184, 0.20)"],
  "--dash-silver-dot-bg": ["#475569", "#CBD5E1"],
  "--dash-silver-dot-ink": ["#FFFFFF", "#0F172A"],

  "--dash-bronze-top": ["#C87240", "#E08D58"],
  "--dash-bronze-bg": ["rgba(253, 234, 220, 0.62)", "rgba(168, 86, 40, 0.18)"],
  "--dash-bronze-bg-end": ["rgba(255, 250, 246, 0.96)", "rgba(32, 21, 17, 0.52)"],
  "--dash-bronze-border": ["rgba(200, 114, 64, 0.36)", "rgba(224, 141, 88, 0.36)"],
  "--dash-bronze-ink": ["#9A4419", "#F5B389"],
  "--dash-bronze-pill": ["rgba(200, 114, 64, 0.16)", "rgba(224, 141, 88, 0.20)"],
  "--dash-bronze-dot-bg": ["#8F3B14", "#F5B389"],
  "--dash-bronze-dot-ink": ["#FFFFFF", "#1F0C04"],

  // Dashboard Không gian 3D (5J — /dashboard)
  "--d2-canvas-top": ["#E5EDF9", "#090D1C"],
  "--d2-canvas-mid": ["#EEF2FA", "#111831"],
  "--d2-canvas-bot": ["#F6EBE1", "#19131C"],
  "--d2-scrim-center": ["rgba(255, 255, 255, 0.14)", "rgba(9, 13, 28, 0.16)"],
  "--d2-scrim-mid": ["rgba(232, 240, 252, 0.48)", "rgba(7, 10, 24, 0.62)"],
  "--d2-scrim-edge": ["rgba(222, 233, 249, 0.68)", "rgba(5, 8, 18, 0.82)"],
  "--d2-scrim-top": ["rgba(238, 244, 252, 0.42)", "rgba(7, 10, 24, 0.56)"],
  "--d2-scrim-bottom": ["rgba(240, 236, 230, 0.44)", "rgba(8, 10, 20, 0.64)"],
  "--d2-radar-stroke": ["rgba(46, 49, 146, 0.14)", "rgba(255, 255, 255, 0.18)"],
  "--d2-callout-line": ["rgba(46, 49, 146, 0.28)", "rgba(255, 255, 255, 0.34)"],
  "--d2-ember": ["#C2410C", "#FF8A3D"],
  "--d2-ember-ink": ["#9A3412", "#FFA25B"],
  "--d2-ember-glow": ["rgba(245, 130, 51, 0.24)", "rgba(255, 138, 61, 0.42)"],
  "--d2-gold": ["#D99400", "#FFD166"],
  "--d2-gold-ink": ["#854D0E", "#FFD166"],
  "--d2-gold-dot-ink": ["#1C1300", "#1C1300"],
  "--d2-silver": ["#475569", "#CBD5E1"],
  "--d2-silver-ink": ["#334155", "#E2E8F0"],
  "--d2-silver-dot-ink": ["#FFFFFF", "#0B1020"],
  "--d2-bronze": ["#9A3412", "#F09E6E"],
  "--d2-bronze-ink": ["#9A3412", "#FDBA74"],
  "--d2-bronze-dot-ink": ["#FFFFFF", "#1A0C04"],

  // Lớp ánh sáng/phủ trắng dùng chung & mặt nạ alpha (cho 1C, 1E, mask-image)
  "--surface-sheen-08": "rgba(255, 255, 255, 0.08)",
  "--surface-sheen-14": "rgba(255, 255, 255, 0.14)",
  "--surface-sheen-16": "rgba(255, 255, 255, 0.16)",
  "--surface-sheen-18": "rgba(255, 255, 255, 0.18)",
  "--surface-sheen-24": "rgba(255, 255, 255, 0.24)",
  "--surface-sheen-32": "rgba(255, 255, 255, 0.32)",
  "--surface-sheen-42": "rgba(255, 255, 255, 0.42)",
  "--surface-sheen-45": "rgba(255, 255, 255, 0.45)",
  "--mask-solid": "#000000",
  "--mask-alpha-88": "rgb(0 0 0 / 0.88)",
  "--mask-alpha-34": "rgb(0 0 0 / 0.34)",

  // Cổng chuyển đổi Workspace (5A-2 — 3D Coverflow Portal)
  "--wp-fg": ["var(--color-text-primary)", "#F8FAFC"],
  "--wp-fg-soft": ["color-mix(in srgb, var(--color-text-primary) 88%, transparent)", "rgb(248 250 252 / 0.9)"],
  "--wp-fg-meta": ["var(--color-text-secondary)", "rgb(226 232 240 / 0.78)"],
  "--wp-canvas-bg-light": "linear-gradient(180deg, #fdfcfa 0%, #f8f7f5 52%, #f4f5f9 100%)",
  "--wp-canvas-bg-dark": "#070c18",
  "--wp-glass": ["rgb(255 255 255 / 0.76)", "rgb(10 17 34 / 0.72)"],
  "--wp-glass-shadow-light":
    "inset 0 1px 0 rgb(255 255 255 / 0.9), 0 0 0 1px rgb(255 255 255 / 0.68), 0 16px 36px -14px rgb(19 31 107 / 0.24)",
  "--wp-glass-shadow-dark":
    "inset 0 1px 0 rgb(255 255 255 / 0.15), 0 0 0 1px rgb(255 255 255 / 0.14), 0 18px 40px -14px rgb(0 0 0 / 0.62)",
  "--wp-btn-glass": ["rgb(255 255 255 / 0.8)", "rgb(255 255 255 / 0.08)"],
  "--wp-btn-ring-light":
    "0 0 0 1px var(--color-border), 0 4px 12px -6px rgb(19 31 107 / 0.14)",
  "--wp-btn-ring-dark": "0 0 0 1px rgb(255 255 255 / 0.14)",
  "--wp-btn-hover-bg": ["#ffffff", "rgb(255 255 255 / 0.16)"],
  "--wp-btn-hover-fg": ["var(--color-text-accent)", "#ffffff"],
  "--wp-btn-hover-shadow-light":
    "0 0 0 1px color-mix(in srgb, var(--color-accent) 35%, transparent), 0 6px 14px -6px rgb(19 31 107 / 0.16)",
  "--wp-btn-hover-shadow-dark": "0 0 0 1px rgb(255 255 255 / 0.24)",
  "--wp-card-bg": ["rgb(255 255 255 / 0.96)", "rgb(17 27 46 / 0.95)"],
  "--wp-card-active": ["#ffffff", "#131f36"],
  "--wp-card-shadow-light":
    "0 0 0 1px var(--color-border), 0 24px 56px -22px rgb(19 31 107 / 0.2)",
  "--wp-card-shadow-dark":
    "0 0 0 1px rgb(148 163 184 / 0.2), 0 30px 70px -20px rgb(0 0 0 / 0.7)",
  "--wp-card-active-shadow-light":
    "0 0 0 1px color-mix(in srgb, var(--color-accent) 28%, transparent), 0 32px 68px -20px rgb(19 31 107 / 0.28)",
  "--wp-card-active-shadow-dark":
    "0 0 0 1px rgb(125 157 255 / 0.42), 0 34px 76px -20px rgb(0 0 0 / 0.84)",
  "--wp-card-glare-a": ["rgb(186 220 255 / 0.34)", "rgb(191 219 254 / 0.16)"],
  "--wp-card-glare-b": ["rgb(243 224 255 / 0.18)", "rgb(147 197 253 / 0.06)"],
  "--wp-p2-fg": "var(--color-text-cyan)",
  "--wp-p2-bg": "var(--color-background-cyan)",
  "--wp-enter-bg": ["var(--deoca-blue)", "var(--color-accent)"],
  "--wp-enter-hover": [
    "var(--deoca-blue-80)",
    "color-mix(in srgb, var(--color-accent) 88%, #ffffff)",
  ],
  "--wp-dock-btn-bg": ["#ffffff", "rgb(26 39 66 / 0.94)"],
  "--wp-dock-btn-fg": ["var(--deoca-blue)", "var(--color-text-accent)"],
  "--wp-dock-btn-shadow-light":
    "0 0 0 1px var(--color-border), 0 6px 14px -6px rgb(19 31 107 / 0.18)",
  "--wp-dock-btn-shadow-dark":
    "0 0 0 1px rgb(148 163 184 / 0.22), 0 8px 20px -8px rgb(0 0 0 / 0.65)",
  "--wp-dock-active-shadow-light":
    "0 0 0 2px var(--deoca-blue), 0 10px 22px -8px rgb(19 31 107 / 0.3)",
  "--wp-dock-active-shadow-dark":
    "0 0 0 2px var(--color-accent), 0 12px 26px -8px rgb(0 0 0 / 0.78)",
  "--wp-dock-dot": ["var(--deoca-blue)", "#ffffff"],
  "--wp-dock-tooltip-bg": "rgb(15 23 42 / 0.94)",
  "--wp-dock-tooltip-fg": "#ffffff",
  "--wp-dock-tooltip-edge": "rgb(255 255 255 / 0.14)",
  "--wp-dock-tooltip-shadow": "0 0 0 1px rgb(255 255 255 / 0.14), 0 10px 24px -6px rgb(6 14 36 / 0.4)",
  "--wp-menu-bg": ["var(--color-background-popover)", "rgb(15 23 42 / 0.96)"],
  "--wp-menu-shadow-light":
    "0 0 0 1px var(--color-border), 0 16px 36px -12px rgb(9 18 42 / 0.34)",
  "--wp-menu-shadow-dark":
    "0 0 0 1px rgb(255 255 255 / 0.14), 0 18px 40px -12px rgb(0 0 0 / 0.72)",
  "--wp-brand-logo-bg": "#ffffff",
  "--wp-brand-logo-shadow-light":
    "0 0 0 1px var(--color-border), 0 8px 20px -8px rgb(19 31 107 / 0.18)",
  "--wp-brand-logo-shadow-dark": "0 8px 20px -6px rgb(0 0 0 / 0.5)",
  "--wp-brand-title-fg": ["var(--deoca-blue)", "#ffffff"],
  "--wp-city-hover-bg": ["var(--color-background-blue)", "rgb(255 255 255 / 0.1)"],
  "--wp-city-hover-fg": ["var(--color-text-accent)", "#ffffff"],
  "--wp-bokeh-bg": ["rgb(255 255 255 / 0.72)", "rgb(224 236 255 / 0.65)"],
  "--wp-pearl-bg-light":
    "radial-gradient(62% 46% at 50% 6%, rgb(255 255 255 / 0.96) 0%, transparent 72%), radial-gradient(46% 42% at 14% 26%, rgb(255 236 224 / 0.44) 0%, transparent 68%), radial-gradient(48% 44% at 86% 22%, rgb(224 240 255 / 0.46) 0%, transparent 70%), radial-gradient(42% 38% at 72% 52%, rgb(246 230 252 / 0.32) 0%, transparent 68%), linear-gradient(126deg, rgb(255 255 255 / 0.86) 0%, rgb(252 248 244 / 0.22) 32%, rgb(255 255 255 / 0.74) 52%, rgb(240 246 255 / 0.26) 74%, rgb(255 255 255 / 0.8) 100%)",
  "--wp-pearl-bg-dark":
    "radial-gradient(62% 46% at 50% 6%, rgb(226 236 255 / 0.08) 0%, transparent 70%), linear-gradient(126deg, rgb(255 255 255 / 0.04) 0%, transparent 36%, rgb(226 238 255 / 0.035) 54%, transparent 78%)",
  "--wp-aura-kpi-light":
    "radial-gradient(58% 54% at 24% 20%, rgb(41 82 224 / 0.24) 0%, transparent 70%), radial-gradient(50% 48% at 78% 26%, rgb(56 189 248 / 0.18) 0%, transparent 72%), radial-gradient(46% 42% at 54% 84%, rgb(225 65 82 / 0.15) 0%, transparent 72%)",
  "--wp-aura-kpi-dark":
    "radial-gradient(58% 54% at 26% 20%, rgb(52 104 246 / 0.36) 0%, transparent 70%), radial-gradient(50% 48% at 78% 28%, rgb(56 189 248 / 0.2) 0%, transparent 72%), radial-gradient(46% 42% at 52% 86%, rgb(225 56 76 / 0.19) 0%, transparent 72%)",
  "--wp-aura-p2-light":
    "radial-gradient(58% 54% at 52% 18%, rgb(14 165 233 / 0.25) 0%, transparent 70%), radial-gradient(52% 50% at 80% 74%, rgb(20 184 166 / 0.21) 0%, transparent 72%), radial-gradient(46% 44% at 20% 66%, rgb(59 130 246 / 0.16) 0%, transparent 72%)",
  "--wp-aura-p2-dark":
    "radial-gradient(58% 54% at 50% 18%, rgb(14 165 233 / 0.35) 0%, transparent 70%), radial-gradient(50% 48% at 80% 76%, rgb(20 184 166 / 0.26) 0%, transparent 72%), radial-gradient(46% 44% at 18% 68%, rgb(99 102 241 / 0.2) 0%, transparent 72%)",
  "--wp-aura-upcoming-light":
    "radial-gradient(56% 52% at 30% 24%, rgb(139 92 246 / 0.2) 0%, transparent 70%), radial-gradient(50% 48% at 74% 72%, rgb(100 116 139 / 0.18) 0%, transparent 72%)",
  "--wp-aura-upcoming-dark":
    "radial-gradient(56% 52% at 32% 24%, rgb(139 92 246 / 0.28) 0%, transparent 70%), radial-gradient(50% 48% at 74% 74%, rgb(148 163 184 / 0.18) 0%, transparent 72%)",

  // Bảng màu minh họa linh vật Yeti (5B — /my/evaluation)
  "--yeti-frame-bg": "#a9ddf3",
  "--yeti-bg": ["#3ad1ff", "#1f8fb8"],
  "--yeti-fur": "#ffffff",
  "--yeti-skin": ["#ddf1fa", "#cde8f5"],
  "--yeti-ink": "#2c4a6b",
  "--yeti-ring": ["#2c4a6b", "#63b5d9"],
  "--yeti-feature": "#25405f",
  "--yeti-blush": "#ff8ca8",
  "--yeti-accent-orange": "#ff6b35",
  "--yeti-accent-gold": "#fbbf24",
  "--yeti-accent-navy": "#1b365d",

  // Phiếu đánh giá KPI (/kpievaluation, /evaluationDetail, /manager/review, /hr/review)
  "--eval-section-badge-bg": ["#2563EB", "#60A5FA"],
  "--eval-section-badge-ink": ["#FFFFFF", "#0B1120"],
  "--eval-section-title": ["#1D4ED8", "#7DD3FC"],
  "--eval-group-bg": [DEOCA_PALETTE.blue.navy, "#2E3B8E"],
  "--eval-group-ink": ["#FFFFFF", "#FFFFFF"],
  "--eval-group-border": ["rgba(255, 255, 255, 0.22)", "rgba(191, 219, 254, 0.36)"],
  "--eval-field-title": [DEOCA_PALETTE.blue.tint80, "#A5C4FF"],
  "--eval-field-border": ["#B9C6DF", "#4A5985"],
  "--eval-table-head-bg": ["#F7F9FE", "#1E2642"],
  "--eval-total-bg": ["#EAF0FF", "#1D2E5E"],
  "--eval-readonly-bg": ["#F7F9FE", "#1F2847"],
  "--eval-error-border": [DEOCA_PALETTE.red.tint60, DEOCA_PALETTE.red.tint60],
  "--eval-error-ink": ["#DC4C52", DEOCA_PALETTE.red.tint40],

  // Nút xuất Excel xanh lá cây fade đồng bộ phong cách gradient DCG (Light / Dark)
  "--excel-green-deep": ["#065F46", "#065F46"],
  "--excel-green-mid": ["#047857", "#059669"],
  "--excel-green-light": ["#10B981", "#10B981"],
};

export const deocaTheme = defineTheme({
  name: "deoca",
  extends: neutralTheme,
  localTokens: deocaLocalTokens,

  // Cấu hình font chữ toàn hệ thống (nạp font Manrope cục bộ từ public/fonts/manrope.ttf)
  typography: {
    scale: { base: 16, ratio: 1.2 },
    body: {
      family: "Manrope",
      fallbacks: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    },
    heading: {
      family: "Manrope",
      fallbacks: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
      weights: { 3: "bold", 4: "bold" },
    },
    code: {
      family: "ui-monospace",
      fallbacks: '"SF Mono", Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
    },
  },

  // Tốc độ hiệu ứng chuyển động chuẩn (đơn vị ms)
  motion: {
    tempo: 0.9,
    character: "crisp",
    fast: 135,
    medium: 260,
    slow: 600,
    ratio: 0.75,
  },

  tokens: {
    // Thang cỡ chữ chuẩn toàn ứng dụng (đồng bộ độ rõ với nhánh VTPhat: thân chữ 14px / 16px, giữ khung gọn)
    // (Trang Đăng nhập .ds-auth-canvas được khóa riêng cỡ chữ trong globals.css để giữ nguyên tỷ lệ)
    "--font-size-xs": "0.75rem",      // 12px (sàn tối thiểu: nhãn phụ, badge nhỏ, metadata)
    "--font-size-sm": "0.875rem",     // 14px (chữ bảng, mô tả, tab lọc, sidebar, nút — khớp --text-body VTPhat)
    "--font-size-base": "1rem",       // 16px (nội dung chính, ô nhập liệu, tiêu đề nhỏ)
    "--font-size-lg": "1.125rem",     // 18px (tiêu đề H3, mục nhỏ)
    "--font-size-xl": "1.375rem",     // 22px (tiêu đề H2 đầu trang / modal)
    "--font-size-2xl": "1.625rem",    // 26px (tiêu đề H1, số KPI nổi bật)

    // Màu nền trang & các bề mặt thẻ (Sáng / Tối)
    "--color-background-body": ["#F2F4F9", "#0E111D"],
    "--color-background-surface": ["#FFFFFF", "#15192B"],
    "--color-background-card": ["#FFFFFF", "#15192B"],
    "--color-background-popover": ["#FFFFFF", "#1D2238"],
    "--color-background-muted": ["#ECF0F7", "#20253D"],

    // Màu nhấn chủ đạo thương hiệu Đèo Cả (Xanh #2E3192 bản Sáng / Xanh sáng #7A86EC bản Tối)
    "--color-accent": [DEOCA_PALETTE.blue.base, "#7A86EC"],
    "--color-accent-muted": [DEOCA_PALETTE.blue.tint20, "#2E31924D"],
    "--color-on-accent": ["#FFFFFF", "#0F1020"],
    "--color-text-accent": [DEOCA_PALETTE.blue.base, "#AEC5E7"],
    "--color-icon-accent": [DEOCA_PALETTE.blue.base, "#AEC5E7"],

    // Phân cấp màu chữ & icon (Chính / Phụ / Vô hiệu hóa)
    "--color-text-primary": [DEOCA_PALETTE.neutral.charcoal, "#F1F3F8"],
    "--color-text-secondary": [DEOCA_PALETTE.neutral.plumDark, DEOCA_PALETTE.neutral.coolLight],
    "--color-text-disabled": [DEOCA_PALETTE.neutral.plumMuted, "#7A727A"],
    "--color-icon-primary": [DEOCA_PALETTE.neutral.charcoal, "#F1F3F8"],
    "--color-icon-secondary": [DEOCA_PALETTE.neutral.plumDark, DEOCA_PALETTE.neutral.coolLight],
    "--color-icon-disabled": [DEOCA_PALETTE.neutral.plumMuted, "#7A727A"],

    // Viền khung, đường phân cách & viền ô nhập liệu (tông xanh-xám lạnh đồng bộ nền Đèo Cả)
    "--color-border": ["#D3DDEA", "#2B324C"],
    "--color-border-emphasized": ["#B9C6DF", "#3E4768"],

    // Màu trạng thái ngữ nghĩa (Thông tin / Lỗi / Cảnh báo — đồng bộ Đỏ, Cam, Xanh Đèo Cả)
    "--color-info": [DEOCA_PALETTE.blue.sky, DEOCA_PALETTE.blue.skyLight],
    "--color-info-muted": ["#AEC5E755", "#3D71B83D"],
    "--color-on-info": ["#FFFFFF", "#121524"],
    "--color-text-info": [DEOCA_PALETTE.blue.sky, DEOCA_PALETTE.blue.skyLight],
    "--color-on-info-muted": [DEOCA_PALETTE.blue.navy, DEOCA_PALETTE.blue.skyLight],

    "--color-error": [DEOCA_PALETTE.red.dark, DEOCA_PALETTE.red.tint80],
    "--color-error-muted": [DEOCA_PALETTE.red.tint20, "#ED1C2438"],
    "--color-on-error": ["#FFFFFF", "#190B0C"],
    "--color-text-error": [DEOCA_PALETTE.red.dark, DEOCA_PALETTE.red.tint40],
    "--color-on-error-muted": [DEOCA_PALETTE.red.dark, DEOCA_PALETTE.red.tint40],

    "--color-warning": [DEOCA_PALETTE.warm.orange, DEOCA_PALETTE.warm.gold],
    "--color-warning-muted": ["#FDBA4D40", "#F5823338"],
    "--color-on-warning": [DEOCA_PALETTE.neutral.charcoal, DEOCA_PALETTE.neutral.charcoal],
    "--color-text-warning": ["#A84E0B", DEOCA_PALETTE.warm.gold],
    "--color-on-warning-muted": ["#7C3806", DEOCA_PALETTE.warm.gold],

    // 7 bảng màu phụ cho Huy hiệu (Badge) & ô icon — ánh xạ sang class Tailwind: bg-{màu}-subtle, border-{màu}-ring, text-{màu}-vivid
    "--color-background-red": ["#FEEBEC", "#4B161B"],
    "--color-border-red": ["#FBBEC2", DEOCA_PALETTE.red.tint80],
    "--color-icon-red": [DEOCA_PALETTE.red.dark, DEOCA_PALETTE.red.tint60],
    "--color-text-red": ["#BE123C", "#FCA5A5"],

    "--color-background-blue": ["#EAF0FF", "#1E2859"],
    "--color-border-blue": ["#B9CEFF", DEOCA_PALETTE.blue.sky],
    "--color-icon-blue": [DEOCA_PALETTE.blue.base, DEOCA_PALETTE.blue.skyLight],
    "--color-text-blue": ["#1D4ED8", "#93C5FD"],

    "--color-background-green": ["#E5F8EF", "#113B2E"],
    "--color-border-green": ["#A7E9C8", "#34D399"],
    "--color-icon-green": ["#059669", "#34D399"],
    "--color-text-green": ["#047857", "#6EE7B7"],

    "--color-background-purple": ["#E6F4FE", "#12344D"],
    "--color-border-purple": ["#A7D8FA", "#38BDF8"],
    "--color-icon-purple": ["#0284C7", "#38BDF8"],
    "--color-text-purple": ["#0369A1", "#7DD3FC"],

    "--color-background-teal": ["#E6FAF7", "#113A38"],
    "--color-border-teal": ["#A7EAE0", "#2DD4BF"],
    "--color-icon-teal": ["#0D9488", "#2DD4BF"],
    "--color-text-teal": ["#0F766E", "#5EEAD4"],

    "--color-background-cyan": ["#E6F7FE", "#12344D"],
    "--color-border-cyan": ["#A8E1FA", "#38BDF8"],
    "--color-icon-cyan": ["#0284C7", "#38BDF8"],
    "--color-text-cyan": ["#0369A1", "#7DD3FC"],

    "--color-background-orange": ["#FFF2E2", "#4A2A10"],
    "--color-border-orange": ["#FCD2A2", DEOCA_PALETTE.warm.orange],
    "--color-icon-orange": ["#C2410C", DEOCA_PALETTE.warm.gold],
    "--color-text-orange": ["#B45309", "#FDBA74"],

    // Thang độ bo góc chuẩn toàn ứng dụng (--radius-*)
    "--radius-none": "0px",
    "--radius-inner": "0.375rem",
    "--radius-element": "0.5rem",
    "--radius-container": "0.75rem",
    "--radius-page": "1.25rem",
    "--radius-full": "9999px",
  },
});
