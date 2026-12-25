import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/noor/AppShell";
import { NoorMascotPreview } from "@/components/noor/NoorMascotPreview";
import { PageHeader } from "@/components/noor/ui-bits";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/noor-preview")({
  head: () => ({
    meta: pageMeta(
      "استوديو شخصية نور والصوت",
      "اختبر نموذج نور ثلاثي الأبعاد التفاعلي بـ Three.js وحالاته الـ ١٦ وأصوات الرياكشن ومختبر الصوت العربي.",
    ),
  }),
  component: NoorPreviewPage,
});

function NoorPreviewPage() {
  return (
    <AppShell>
      <PageHeader
        title="استوديو شخصية نور والصوت"
        subtitle="تجربة حية لنموذج نور ثلاثي الأبعاد التفاعلي بـ Three.js بحالاته الـ ١٦، مع تجربة حركة المنقار وأصوات الرياكشن ومختبر الصوت العربي."
        badge={false}
      />
      <NoorMascotPreview />
    </AppShell>
  );
}
