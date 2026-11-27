"use client";

import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Layers } from "lucide-react";
import { PageFrame, TagBadge } from "@/components/ds";
import { useMyMenus } from "@/features/menus/components/MenuAccessGuard";

export default function B2SalaryEvaluationPage() {
  const { activeWorkspaceName } = useMyMenus();

  return (
    <PageFrame maxWidth="narrow">
      <div className="flex min-h-[calc(100dvh-14rem)] items-center justify-center py-6">
        <Card padding={6} elevation="low" className="w-full max-w-2xl">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-subtle text-blue-vivid">
                <Layers className="h-5 w-5" aria-hidden="true" />
              </span>
              <TagBadge
                tone="blue"
                label={`Workspace 2 · ${activeWorkspaceName || "Đánh giá P2"}`}
              />
            </div>

            <Heading level={2}>Đánh giá P2</Heading>

            <Text type="supporting">
              Màn hình nghiệp vụ Đánh giá P2 đang sẵn sàng tích hợp tại đường dẫn này.
            </Text>
          </div>
        </Card>
      </div>
    </PageFrame>
  );
}
