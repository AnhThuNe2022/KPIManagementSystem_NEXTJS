"use client";

import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Layers } from "lucide-react";
import { PageFrame, PageHeader, TagBadge } from "@/components/ds";
import { useMyMenus } from "@/features/menus/components/MenuAccessGuard";

export default function B2SalaryEvaluationPage() {
  const { activeWorkspaceName } = useMyMenus();
  const workspaceLabel = `Workspace 2 · ${activeWorkspaceName || "Đánh giá P2"}`;

  return (
    <PageFrame maxWidth="full">
      <PageHeader
        artwork="evaluation"
        contextDomain="ĐÁNH GIÁ LƯƠNG P2 · WORKSPACE 2"
        icon={<Layers className="h-5 w-5" />}
        title="Đánh giá P2"
        description="Màn hình nghiệp vụ Đánh giá P2 đang sẵn sàng tích hợp tại đường dẫn này."
        badge={<TagBadge tone="blue" label={workspaceLabel} />}
      />

      <Card padding={4} elevation="low">
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/40 px-4 py-10 text-center">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-subtle text-blue-vivid">
            <Layers className="h-5 w-5" aria-hidden="true" />
          </span>
          <Heading level={4}>Khu vực nghiệp vụ Đánh giá P2</Heading>
          <div className="max-w-md">
            <Text type="supporting">
              Dữ liệu và biểu mẫu đánh giá lương P2 sẽ hiển thị trực tiếp tại đây ngay khi kết nối API phân hệ {activeWorkspaceName || "Đánh giá P2"}.
            </Text>
          </div>
        </div>
      </Card>
    </PageFrame>
  );
}
