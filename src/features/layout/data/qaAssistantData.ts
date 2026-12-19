export const QA_ROBOT_LOTTIE_URL =
  "https://lottie.host/embed/484d033a-8b3c-46a3-8342-a77c7a65f53b/iTKZAwrXEg.lottie";

export type QaCategory = "general" | "hr";

export type QaIconName = "shield" | "key" | "phone" | "search" | "userCog";

export type QaCalloutTone = "info" | "success" | "warning" | "danger";

export interface QaCaseCard {
  badge: string;
  title: string;
  body: string;
  tone: QaCalloutTone;
}

export interface QaRoleRule {
  code: string;
  condition: string;
  roles?: string[];
  details: string[];
  tone?: QaCalloutTone;
}

export type QaAnswerBlock =
  | { type: "paragraph"; text: string }
  | { type: "callout"; title?: string; text: string; tone: QaCalloutTone }
  | { type: "bullets"; title?: string; items: string[] }
  | { type: "cases"; intro?: string; items: QaCaseCard[] }
  | { type: "steps"; items: Array<{ step: number; text: string }> }
  | {
      type: "hierarchy";
      title: string;
      levels: string[];
      principlesTitle: string;
      principles: string[];
    }
  | { type: "roleRules"; title: string; items: QaRoleRule[] };

export interface QaQuickLink {
  label: string;
  href: string;
}

export interface QaItem {
  id: string;
  category: QaCategory;
  icon: QaIconName;
  question: string;
  shortLabel: string;
  keywords: string[];
  blocks: QaAnswerBlock[];
  quickLink?: QaQuickLink;
}

export const QA_GREETING = "Xin chào 👋 Bạn hãy chọn câu hỏi bên dưới nhé!";

export const QA_ITEMS: QaItem[] = [
  {
    id: "check-on-entry",
    category: "general",
    icon: "shield",
    question: "Khi mới vào hệ thống, cần kiểm tra những gì?",
    shortLabel: "Kiểm tra khi mới vào hệ thống",
    keywords: [
      "mới vào",
      "kiểm tra",
      "mã hệ thống",
      "ht",
      "đơn vị",
      "phòng ban",
      "nhóm chức vụ",
      "biểu mẫu",
      "ban nhân sự",
    ],
    blocks: [
      {
        type: "paragraph",
        text: "Bạn cần kiểm tra các thông tin cơ bản như: mã hệ thống (HT), Đơn vị, Phòng Ban.",
      },
      {
        type: "callout",
        tone: "info",
        title: "Lưu ý quan trọng về Nhóm chức vụ",
        text: "Đặc biệt, hãy chú ý kiểm tra nhóm chức vụ, vì nhóm chức vụ quyết định loại biểu mẫu phù hợp. Nếu thông tin nhóm chức vụ không chính xác, vui lòng liên hệ Ban Nhân sự để điều chỉnh.",
      },
    ],
    quickLink: {
      label: "Mở Thông tin tài khoản cá nhân",
      href: "/user/infor",
    },
  },
  {
    id: "missing-system-code",
    category: "general",
    icon: "key",
    question: "Mã hệ thống không hiển thị hoặc không đúng thì phải làm sao?",
    shortLabel: "Lỗi mã hệ thống (HT)",
    keywords: [
      "mã hệ thống",
      "mã ht",
      "không hiển thị",
      "không đúng",
      "sai",
      "email",
      "tài khoản cá nhân",
      "đánh giá",
    ],
    blocks: [
      {
        type: "cases",
        intro: "Có 2 trường hợp:",
        items: [
          {
            badge: "Trường hợp 1",
            title: "Không có mã hệ thống",
            body: "Kiểm tra email tại “Thông tin tài khoản cá nhân”. Nếu email đúng, bạn vẫn có thể tiếp tục đánh giá.",
            tone: "success",
          },
          {
            badge: "Trường hợp 2",
            title: "Có mã hệ thống nhưng sai",
            body: "Liên hệ Ban Nhân sự ngay và không thực hiện đánh giá cho đến khi thông tin được cập nhật đúng.",
            tone: "danger",
          },
        ],
      },
    ],
    quickLink: {
      label: "Kiểm tra Thông tin tài khoản cá nhân",
      href: "/user/infor",
    },
  },
  {
    id: "contact-hr",
    category: "general",
    icon: "phone",
    question: "Những trường hợp nào cần liên hệ Ban Nhân sự?",
    shortLabel: "Khi nào cần liên hệ Ban Nhân sự",
    keywords: [
      "liên hệ",
      "ban nhân sự",
      "hr",
      "không có bản đánh giá",
      "chức vụ",
      "thông tin cá nhân",
      "mã hệ thống",
      "email",
    ],
    blocks: [
      {
        type: "bullets",
        title: "Bạn cần liên hệ Ban Nhân sự trong các trường hợp sau:",
        items: [
          "Không có bản đánh giá phù hợp với chức vụ hiện tại",
          "Thông tin cá nhân không chính xác (mã hệ thống, email)",
        ],
      },
    ],
    quickLink: {
      label: "Xem hồ sơ & Báo sai thông tin",
      href: "/user/infor",
    },
  },
  {
    id: "search-tips",
    category: "general",
    icon: "search",
    question: "Những lưu ý quan trọng khi tìm kiếm thông tin",
    shortLabel: "Lưu ý khi tìm kiếm thông tin",
    keywords: ["tìm kiếm", "lưu ý", "mã hệ thống", "mã ht", "chính xác"],
    blocks: [
      {
        type: "callout",
        tone: "info",
        title: "Mẹo tìm nhanh & chính xác",
        text: "Khi tìm kiếm thông tin, bạn nên ưu tiên tìm theo mã hệ thống (mã HT) để đảm bảo kết quả chính xác.",
      },
    ],
  },
  {
    id: "hr-change-template",
    category: "hr",
    icon: "userCog",
    question: "Hướng dẫn HR thay đổi loại biểu mẫu của nhân viên",
    shortLabel: "HR đổi loại biểu mẫu nhân viên",
    keywords: [
      "hr",
      "biểu mẫu",
      "thay đổi",
      "nhóm chức danh",
      "vai trò",
      "role",
      "employee",
      "manager",
      "director",
      "qlct",
      "qlcc",
      "nhân viên",
      "hr summary",
      "chỉnh sửa",
    ],
    blocks: [
      {
        type: "steps",
        items: [
          { step: 1, text: "Truy cập màn hình “Chỉnh sửa thông tin nhân viên”" },
          { step: 2, text: "Tìm kiếm nhân viên cần điều chỉnh" },
          { step: 3, text: "Nhấn Chỉnh sửa" },
          {
            step: 4,
            text: "Trường “Nhóm chức danh” sẽ quyết định nhân viên sử dụng loại biểu mẫu nào.",
          },
          {
            step: 5,
            text: "Sau khi điều chỉnh, cần đặc biệt lưu ý mục “Vai trò”",
          },
        ],
      },
      {
        type: "hierarchy",
        title: "Thứ tự vai trò từ thấp đến cao",
        levels: ["Employee", "Manager", "Director"],
        principlesTitle: "Nguyên tắc quan trọng",
        principles: [
          "Cấp cao đã bao gồm quyền của cấp thấp",
          "Có Manager → không cần Employee",
          "Có Director → không cần Manager, Employee",
          "Chỉ giữ vai trò cao nhất (trừ trường hợp đặc biệt)",
        ],
      },
      {
        type: "roleRules",
        title: "Chi tiết từng trường hợp",
        items: [
          {
            code: "5.1",
            condition: "Nhóm chức danh = Nhân viên",
            roles: ["Employee"],
            details: [
              "Lưu ý: Nếu nhân viên không có vai trò đặc biệt nào khác thì hệ thống mặc định đã là Employee, không cần gán thêm.",
            ],
          },
          {
            code: "5.2",
            condition: "Nhóm chức danh = QLCT",
            roles: ["Manager"],
            details: ["Bỏ vai trò Employee (Nếu có)."],
          },
          {
            code: "5.3",
            condition: "Nhóm chức danh = QLCC",
            roles: ["Director"],
            details: ["Bỏ vai trò Employee và Manager (vì là cấp cao hơn)."],
          },
          {
            code: "5.4",
            condition: "Nhân viên làm biểu mẫu NV nhưng vẫn là quản lý trực tiếp (cần duyệt)",
            roles: ["Employee", "Manager"],
            tone: "info",
            details: [
              "Đặt Nhóm chức danh = Nhân viên (dùng biểu mẫu NV).",
              "Đồng thời thêm vai trò Manager (để duyệt).",
              "Bắt buộc phải có đủ 2 vai trò: Employee và Manager.",
            ],
          },
          {
            code: "5.5",
            condition: "Các vai trò khác như HR, HR Summary,...",
            tone: "warning",
            details: [
              "Không tự ý xóa nếu đã được gán sẵn.",
              "Đây là các quyền phục vụ cho HR chấm điểm và tổng hợp.",
              "Khi thay đổi biểu mẫu cho các nhân sự này, chỉ cần thêm vai trò phù hợp ở trên, không xóa các quyền HR hiện có.",
            ],
          },
        ],
      },
    ],
    quickLink: {
      label: "Mở Quản lý nhân viên",
      href: "/admin/UserInfor",
    },
  },
];
