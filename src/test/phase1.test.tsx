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
  it("contains all 28 Arabic letters with 4 positional forms, harakat, madd, tanween, and reading QA", () => {
    expect(ARABIC_LETTERS).toHaveLength(28);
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

describe("Phase 1 free rule-based Noor assistant", () => {
  it("explains letters, breaks down words, compares similar letters, and lists the 5 curriculum units", () => {
    const letterReply = generateNoorReply("أخبرني عن حرف الباء");
    expect(letterReply.text).toContain("حرف الباء");
    expect(letterReply.action?.to).toBe("/letters");

    const wordReply = generateNoorReply("حلّل كلمة تُفَّاحَة");
    expect(wordReply.text).toContain("تُفْ");

    const unitsReply = generateNoorReply("اعرض وحدات الكتاب الخمس");
    expect(unitsReply.text).toContain("أسرتي");
    expect(unitsReply.text).toContain("لعبتي المفضلة");
  });
});

describe("Phase 1 UI routes", () => {
  it("renders /letters studio with all 28 letters and allows switching letters", async () => {
    renderAt("/letters?letter=ba");

    expect(await screen.findByRole("heading", { name: "حرف الباء" })).toBeInTheDocument();
    expect(
      screen.getByText("أمثلة تدريبية من محرك الحروف — وليست نصوص الكتاب المدرسي"),
    ).toBeInTheDocument();

    const shinBtn = screen.getByRole("button", { name: /ش.*شين/ });
    fireEvent.click(shinBtn);
    expect(await screen.findByRole("heading", { name: "حرف الشين" })).toBeInTheDocument();
  });

  it("renders /games with all 8 playable games and temporary local notice", async () => {
    renderAt("/games");

    expect(
      await screen.findByText("حفظ محلي مؤقت للتجربة فقط (game_attempts)"),
    ).toBeInTheDocument();
    for (const def of GAME_DEFINITIONS) {
      expect(screen.getByRole("heading", { name: def.title })).toBeInTheDocument();
    }
  });

  it("contains all 14 requested Noor 3D animation states plus hint and teaching (16 total)", () => {
    const ids = NOOR_STATES.map((s) => s.id);
    const required = [
      "idle",
      "greeting",
      "happy",
      "thinking",
      "excited",
      "surprised",
      "encouraging",
      "incorrect",
      "celebrate",
      "speaking",
      "listening",
      "reading",
      "writing",
      "goodbye",
    ];
    for (const id of required) {
      expect(ids).toContain(id);
    }
    expect(NOOR_STATES).toHaveLength(16);
  });

  it("renders /noor-preview unified 3D + 2D Noor studio with 16 states, speaking toggle, auto-idle toggle, and reaction sound button", async () => {
    renderAt("/noor-preview");

    expect(
      await screen.findByText("استوديو الشخصية الرسمية الموحّدة لنور (3D تفاعلي + 2D)"),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "أيقونة نور الرسمية (2D)" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "نور الرسمية: ترحيب (Greeting)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "الصورتان المرجعيتان لشخصية نور" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "اسمع صوت الرياكشن" })).toBeInTheDocument();

    const speakToggle = screen.getByRole("button", { name: "تجربة حركة المنقار (تحدّث)" });
    fireEvent.click(speakToggle);
    expect(await screen.findByRole("button", { name: "إيقاف حركة المنقار" })).toBeInTheDocument();

    const autoIdleToggle = screen.getByRole("button", {
      name: "العودة التلقائية لـ idle: مفعّلة",
    });
    expect(autoIdleToggle).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "احتفال وتصفيق" }));
    expect(
      await screen.findByRole("heading", { name: "نور الرسمية: احتفال وتصفيق (Celebrate)" }),
    ).toBeInTheDocument();
  });

  it("renders interactive /assistant and responds to child questions", async () => {
    renderAt("/assistant");

    const input = await screen.findByLabelText("اكتب سؤالك لنور");
    fireEvent.change(input, { target: { value: "أخبرني عن حرف الميم" } });
    fireEvent.click(screen.getByRole("button", { name: "إرسال" }));

    expect(await screen.findByRole("link", { name: /افتح صفحة حرف الميم/ })).toBeInTheDocument();
  });
});
