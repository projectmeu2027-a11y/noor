import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/noor/AppShell";
import { NoorMascotPreview } from "@/components/noor/NoorMascotPreview";
import { PageHeader } from "@/components/noor/ui-bits";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/noor-preview")({
  head: () => ({
    meta: pageMeta(
      "معاينة شخصية نور",
      "مقارنة شخصية نور الحالية بالتصميم المقترح مع تعبيرات وحركات تفاعلية قبل الاعتماد.",
    ),
  }),
  component: NoorPreviewPage,
});

function NoorPreviewPage() {
  return (
    <AppShell>
      <PageHeader
        title="معاينة شخصية نور الجديدة"
        subtitle="شاهد مقارنة حية بين البومة نور الحالية والتعبيرات والحركات الجديدة المقترحة قبل استبدالها."
        badge={false}
      />
      <NoorMascotPreview />
    </AppShell>
  );
}
