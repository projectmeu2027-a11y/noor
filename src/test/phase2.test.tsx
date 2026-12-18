import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { AudioControlsBar } from "@/components/noor/AudioControlsBar";
import { VoiceLabCard } from "@/components/noor/VoiceLabCard";
import { VoiceRecorderPanel } from "@/components/noor/VoiceRecorderPanel";
import {
  getAudioPreferences,
  listArabicVoices,
  NOOR_REACTION_LABELS,
  playNoorReactionSound,
  speakArabic,
  updateAudioPreferences,
  VOICE_TEST_SENTENCES,
} from "@/lib/audio";
import { NOOR_STATES } from "@/lib/noor-states";
import { renderAt } from "./render-at";

describe("Phase 2 learning flow: writing canvas and voice recorder", () => {
  it("renders all 6 sequential tabs in /letters and switches to the interactive writing canvas", async () => {
    renderAt("/letters?letter=ba");

    expect(await screen.findByRole("tab", { name: "٤. الكتابة التفاعلية" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "٥. القراءة والتسجيل" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "٦. الاختبار واللعب" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "٤. الكتابة التفاعلية" }));

    expect(await screen.findByLabelText("لوحة كتابة حرف الباء (منفصل)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "شاهد اتجاه الكتابة" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "١. تتبّع الحرف" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText(/لا تُمنح درجات آلية زائفة للخط/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "٢. اكتب بنفسك" }));
    expect(screen.getByRole("button", { name: "تلميح خفيف" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /كلمة \(/ }));
    expect(screen.getByLabelText(/لوحة كتابة حرف الباء \(كلمة/)).toBeInTheDocument();
  });

  it("switches to reading tab in /letters and displays local voice recording privacy note", async () => {
    renderAt("/letters?letter=mim");

    fireEvent.click(await screen.findByRole("tab", { name: "٥. القراءة والتسجيل" }));

    expect(
      await screen.findByRole("heading", { name: "سجّل صوتك وقارنه بالنموذج" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/التسجيل محفوظ مؤقتًا على جهازك فقط لإعادة السماع، ولا يُرفع إلى أي خادم/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "النطق النموذجي" })).toBeInTheDocument();
  });

  it("handles unsupported MediaRecorder gracefully in VoiceRecorderPanel", () => {
    render(<VoiceRecorderPanel modelText="بَيْت" modelLabel="كلمة" />);

    fireEvent.click(screen.getByRole("button", { name: "ابدأ التسجيل" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "المتصفح الحالي لا يدعم تسجيل الصوت بالميكروفون.",
    );
  });

  it("navigates step-by-step with Next/Previous controls inside /letters", async () => {
    renderAt("/letters?letter=ba");

    const nextBtn = await screen.findByRole("button", {
      name: /التالي: ٢\. الحركات والتنوين/,
    });
    fireEvent.click(nextBtn);
    expect(
      await screen.findByRole("heading", { name: "الحركات القصيرة والسكون والشدة" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /السابق: ١\. الأشكال والتدريب/ }));
    expect(
      await screen.findByRole("heading", { name: "أشكال حرف الباء في الكلمات" }),
    ).toBeInTheDocument();
  });
});

describe("Phase 2 academic honesty on /assistant", () => {
  it("displays rule-based disclaimer and comparison card without claiming generative AI", async () => {
    renderAt("/assistant");

    expect(
      await screen.findByText("شفافية أكاديمية: مساعد قواعد محلي (ليس ذكاءً اصطناعيًا توليديًا)"),
    ).toBeInTheDocument();
    expect(screen.getByText("الحالي: مساعد قواعد محلي (مجاني)")).toBeInTheDocument();
    expect(screen.getByText("خيار مستقبلي: نموذج ذكاء اصطناعي (LLM)")).toBeInTheDocument();
  });
});

describe("Phase 3 3D Noor 16 states and persistent audio controls", () => {
  beforeEach(() => {
    updateAudioPreferences({ volume: 0.9, muted: false, slowDefault: false });
  });

  it("defines all 16 unique official Noor character states", () => {
    const expectedIds = [
      "idle",
      "greeting",
      "happy",
      "thinking",
      "excited",
      "surprised",
      "encouraging",
      "incorrect",
      "hint",
      "celebrate",
      "reading",
      "listening",
      "speaking",
      "teaching",
      "writing",
      "goodbye",
    ];
    expect(NOOR_STATES).toHaveLength(16);
    expect(NOOR_STATES.map((s) => s.id)).toEqual(expectedIds);
    for (const s of NOOR_STATES) {
      expect(s.label).toBeTruthy();
      expect(s.sampleSpeech).toBeTruthy();
      expect(s.imageUrl).toMatch(/^\/assets\/noor-official\//);
      expect(s.motionClass).toBeTruthy();
    }
  });

  it("respects mute and persists volume preferences in AudioControlsBar", async () => {
    updateAudioPreferences({ muted: true });
    const mutedResult = await speakArabic("أهلًا يا صديقي");
    expect(mutedResult.used).toBe("muted");
    expect(mutedResult.played).toBe(false);

    updateAudioPreferences({ muted: false, volume: 0.65 });
    render(<AudioControlsBar replayText="مرحبا" />);
    const muteBtn = screen.getByRole("button", { name: "كتم الصوت" });
    fireEvent.click(muteBtn);
    expect(getAudioPreferences().muted).toBe(true);
  });

  it("defines reaction sound labels for all 16 Noor states and persists reactionsEnabled", () => {
    expect(Object.keys(NOOR_REACTION_LABELS)).toHaveLength(16);
    for (const state of NOOR_STATES) {
      expect(NOOR_REACTION_LABELS[state.id]).toBeTruthy();
      expect(() => playNoorReactionSound(state.id)).not.toThrow();
    }
    updateAudioPreferences({ reactionsEnabled: false });
    expect(getAudioPreferences().reactionsEnabled).toBe(false);
    expect(() => playNoorReactionSound("celebrate")).not.toThrow();
    updateAudioPreferences({ reactionsEnabled: true });
    expect(Array.isArray(listArabicVoices())).toBe(true);
  });

  it("renders VoiceLabCard with all 5 requested Arabic audition sentences and natural female TTS controls", () => {
    expect(VOICE_TEST_SENTENCES).toHaveLength(5);
    render(<VoiceLabCard />);

    for (const sentence of VOICE_TEST_SENTENCES) {
      expect(screen.getByText(new RegExp(sentence.slice(0, 14)))).toBeInTheDocument();
    }
    expect(screen.getByRole("button", { name: "معلمة دافئة (Kore)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "نبرة لطيفة ومشرقة (Zephyr)" })).toBeInTheDocument();
    expect(screen.getByText(/Gemini 3\.8 TTS الخادمي/)).toBeInTheDocument();
    expect(screen.getByText(/تسجيلات بشرية أصلية/)).toBeInTheDocument();
    expect(screen.getByText(/Web Speech \(البديل الاحتياطي\)/)).toBeInTheDocument();
  });
});
