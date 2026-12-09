import { createFileRoute } from "@tanstack/react-router";
import { Layers, Puzzle, Shapes, Target } from "lucide-react";

import { AppShell } from "@/components/noor/AppShell";
import { buttonStyles } from "@/components/noor/button-styles";
import { Mascot } from "@/components/noor/Mascot";
import { Card, NoticeBanner, PageHeader } from "@/components/noor/ui-bits";
import { games } from "@/lib/placeholder-data";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/games")({
  head: () => ({ meta: pageMeta("الألعاب التعليمية", "ألعاب تعليمية تساعد الطفل على التدرّب على القراءة في منصة نور.") }),
  component: GamesPage,
});

const icons = { puzzle: Puzzle, shapes: Shapes, target: Target, layers: Layers };

function GamesPage() {
  return (
    <AppShell>
      <PageHeader
        title="الألعاب التعليمية"
        subtitle="العب وتعلّم مع نور!"
        aside={<Mascot priority className="w-24 sm:w-32" />}
      />
      <NoticeBanner title="الألعاب قيد الإعداد">
        هذه بطاقات تعرض شكل صفحة الألعاب فقط، وستُضاف الألعاب نفسها لاحقًا.
      </NoticeBanner>

      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        {games.map((game) => {
          const Icon = icons[game.icon];
          return (
            <Card key={game.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5">
              <span className="flex size-20 items-center justify-center rounded-3xl bg-gradient-gold text-gold-foreground">
                <Icon className="size-10" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-2xl font-bold text-foreground">{game.title}</h2>
                <p className="mt-1 text-muted-foreground">{game.description}</p>
                <button type="button" disabled className={cn(buttonStyles({ size: "sm" }), "mt-3")}>
                  قريبًا
                </button>
              </div>
            </Card>
          );
        })}
      </div>
    </AppShell>
  );
}
