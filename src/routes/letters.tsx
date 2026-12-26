import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/noor/AppShell";
import { LetterStudio } from "@/components/noor/LetterStudio";
import { Mascot } from "@/components/noor/Mascot";
import { PageHeader } from "@/components/noor/ui-bits";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/letters")({
  validateSearch: (search: Record<string, unknown>): { letter?: string } => {
    const out: { letter?: string } = {};
    if (typeof search["letter"] === "string" && search["letter"].trim()) {
      out.letter = search["letter"].trim();
    }
    return out;
  },
  head: () => ({
    meta: pageMeta(
      "حروف الوحدة الأولى: أسرتي",
      "تعلّم حروف الوحدة الأولى «أسرتي» (ا/ى، و، ي، ب، م) بأشكالها والحركات والمدود مع نور.",
    ),
  }),
  component: LettersPage,
});

function LettersPage() {
  const search = Route.useSearch();

  return (
    <AppShell>
      <PageHeader
        title="حروف الوحدة الأولى: أسرتي"
        subtitle="تعلّم حروف الوحدة الأولى (الألف، الواو، الياء، الباء، الميم) بأشكالها وحركاتها ومدودها وكتابتها مع نور."
        badge={false}
        aside={<Mascot priority className="w-24 sm:w-32" />}
      />
      <LetterStudio initialLetter={search.letter} />
    </AppShell>
  );
}
