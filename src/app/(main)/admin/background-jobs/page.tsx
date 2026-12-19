import { BackgroundJobMonitor } from "@/features/background-jobs/components/BackgroundJobMonitor";

export const metadata = {
  title: "Giám sát tác vụ nền | Đèo Cả KPI",
  description: "Theo dõi trạng thái và lịch sử thực thi tác vụ nền",
};

export default function AdminBackgroundJobsPage() {
  return <BackgroundJobMonitor />;
}
