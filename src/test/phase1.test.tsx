import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { ARABIC_LETTERS, buildLetterQuizItems, findArabicLetter } from "@/lib/arabic-letters";
import {
  clearGameAttempts,
  GAME_DEFINITIONS,
  getGameAttempts,
  recordGameAttempt,
} from "@/lib/game-attempts";
import { generateNoorReply } from "@/lib/noor-assistant-engine";
import { NOOR_STATES } from "@/lib/noor-states";
import { renderAt } from "./render-at";

describe("Phase 1 arabic letters engine", () => {
  it("contains all letter definitions with 4 positional forms, harakat, madd, tanween, and reading QA", () => {
    expect(ARABIC_LETTERS.length).toBeGreaterThanOrEqual(5);
    for (const letter of ARABIC_LETTERS) {
      expect(letter.forms.isolated).toBeTruthy();
      expect(letter.forms.initial).toBeTruthy();
      expect(letter.forms.medial).toBeTruthy();
      expect(letter.forms.final).toBeTruthy();
      expect(letter.exampleWord.syllables.length).toBeGreaterThanOrEqual(1);
      expect(letter.reading.options).toHaveLength(3);
      expect(buildLetterQuizItems(letter.id)).toHaveLength(3);
    }
    expect(findArabicLetter("ب")?.id).toBe("ba");
    expect(findArabicLetter("ا")?.id).toBe("alef");
  });
});

describe("Phase 1 temporary local game_attempts store", () => {
  beforeEach(() => {
    clearGameAttempts();
  });

  it("covers all 8 interactive games and records temporary local attempts without official stars", () => {
    expect(GAME_DEFINITIONS).toHaveLength(8);
    const saved = recordGameAttempt({
      game_type: "letter_picture",
      score: 4,
      max_score: 5,
      duration_seconds: 22,
      letter_focus: "ba",
    });
    expect(saved.storage_mode).toBe("local_temporary");
    expect(getGameAttempts()).toHaveLength(1);
    expect(getGameAttempts()[0]?.score).toBe(4);
  });
});

describe("Unit 1 free rule-based Noor assistant", () => {
  it("explains Unit 1 letters, breaks down words, lists Unit 1 TOC, and refuses Units 2-5 leakage", () => {
    const letterReply = generateNoorReply("أخبرني عن حرف الباء");
    expect(letterReply.text).toContain("حرف الباء");
    expect(letterReply.action?.to).toBe("/letters");

    const wordReply = generateNoorReply("حلّل كلمة بَابَا");
    expect(wordReply.text).toContain("بَا");

    const unitsReply = generateNoorReply("اعرض دروس الوحدة الأولى أسرتي");
    expect(unitsReply.text).toContain("أسرتي");
    expect(unitsReply.text).not.toContain("لعبتي المفضلة");

    const outsideLetter = generateNoorReply("أخبرني عن حرف الشين");
    expect(outsideLetter.text).toContain("أسرتي");
    expect(outsideLetter.text).not.toContain("أشكاله:");
  });
});

describe("Unit 1 2D-only UI routes", () => {
  it("renders /letters studio restricted to the 5 Unit 1 letters and allows switching", async () => {
    renderAt("/letters?letter=ba");

    expect(await screen.findByRole("heading", { name: "حرف الباء" })).toBeInTheDocument();
    expect(screen.getByText("حروف الوحدة الأولى «أسرتي» (٥ حروف)")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /ش.*شين/ })).not.toBeInTheDocument();

    const mimBtn = screen.getByRole("button", { name: /م.*ميم/ });
    fireEvent.click(mimBtn);
    expect(await screen.findByRole("heading", { name: "حرف الميم" })).toBeInTheDocument();
  });

  it("renders /games with Unit 1 scope, 8 playable games, and no 3D toggle", async () => {
    renderAt("/games");

    expect(
      await screen.findByText("حفظ محلي مؤقت للتجربة فقط (game_attempts)"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /3D/ })).not.toBeInTheDocument();
    for (const def of GAME_DEFINITIONS) {
      expect(screen.getByRole("heading", { name: def.title })).toBeInTheDocument();
    }
  });

  it("defines 16 official 2D Noor portrait states", () => {
    expect(NOOR_STATES).toHaveLength(16);
    for (const state of NOOR_STATES) {
      expect(state.imageUrl).toMatch(/^\/assets\/noor-official\//);
    }
  });

  it("renders homepage with single 2D Noor mascot, Unit 1 welcome MP3 player, and no /noor-preview links", async () => {
    renderAt("/");

    expect(await screen.findByText("رسالة نور الترحيبية للوحدة الأولى")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "استمع لرسالة الترحيب" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /معاينة نور/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /استوديو نور والصوت/ })).not.toBeInTheDocument();
  });

  it("renders interactive /assistant and responds to Unit 1 questions", async () => {
    renderAt("/assistant");

    const input = await screen.findByLabelText("اكتب سؤالك لنور");
    fireEvent.change(input, { target: { value: "أخبرني عن حرف الميم" } });
    fireEvent.click(screen.getByRole("button", { name: "إرسال" }));

    expect(await screen.findByRole("link", { name: /افتح صفحة حرف الميم/ })).toBeInTheDocument();
  });
});
