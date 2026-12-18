import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/noor/AppShell";
import { NoorMascotPreview } from "@/components/noor/NoorMascotPreview";
import { PageHeader } from "@/components/noor/ui-bits";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/noor-preview")({
  head: () => ({
    meta: pageMeta(
      "استوديو شخصية نور والصوت",
      "اختبر شخصية نور الرسمية الموحّدة بحالاتها الـ ١٦ وأصوات الرياكشن ومختبر الصوت العربي.",
    ),
  }),
  component: NoorPreviewPage,
});

function NoorPreviewPage() {
  return (
    <AppShell>
      <PageHeader
        title="استوديو شخصية نور والصوت"
        subtitle="تجربة حية للشخصية الرسمية الموحّدة بحالاتها الـ ١٦، وأصوات الرياكشن، ومختبر الأصوات النسائية العربية."
        badge={false}
      />
      <NoorMascotPreview />
    </AppShell>
  );
}
