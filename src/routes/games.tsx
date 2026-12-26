import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/noor/AppShell";
import { GamesArena } from "@/components/noor/GamesArena";
import { Mascot } from "@/components/noor/Mascot";
import { PageHeader } from "@/components/noor/ui-bits";
import type { GameType } from "@/lib/game-attempts";
import { pageMeta } from "@/lib/seo";

const VALID_GAMES: readonly GameType[] = [
  "letter_picture",
  "listen_pick_letter",
  "drag_order_word",
  "missing_letter",
  "similar_letters",
  "word_picture",
  "build_syllables",
  "read_comprehension",
];

export const Route = createFileRoute("/games")({
  validateSearch: (search: Record<string, unknown>): { game?: GameType; letter?: string } => {
    const rawGame = typeof search["game"] === "string" ? (search["game"] as GameType) : undefined;
    const rawLetter = typeof search["letter"] === "string" ? search["letter"] : undefined;
    const out: { game?: GameType; letter?: string } = {};
    if (rawGame && VALID_GAMES.includes(rawGame)) out.game = rawGame;
    if (rawLetter) out.letter = rawLetter;
    return out;
  },
  head: () => ({
    meta: pageMeta(
      "ألعاب الوحدة الأولى: أسرتي",
      "٨ ألعاب تعليمية تفاعلية لتعلّم حروف الوحدة الأولى «أسرتي» (ا، و، ي، ب، م) في منصة نور.",
    ),
  }),
  component: GamesPage,
});

function GamesPage() {
  const search = Route.useSearch();

  return (
    <AppShell>
      <PageHeader
        title="الألعاب التعليمية — وحدة أسرتي"
        subtitle="العب وتدرّب مع نور على حروف الوحدة الأولى (ا، و، ي، ب، م) والمدود والحركات!"
        badge={false}
        aside={<Mascot priority className="w-24 sm:w-32" />}
      />
      <GamesArena initialGame={search.game} initialLetter={search.letter} />
    </AppShell>
  );
}
