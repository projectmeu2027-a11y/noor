import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { AudioControlsBar } from "@/components/noor/AudioControlsBar";
import { VoiceRecorderPanel } from "@/components/noor/VoiceRecorderPanel";
import {
  getAudioPreferences,
  NOOR_UNIT1_WELCOME_AUDIO_URL,
  NOOR_UNIT1_WELCOME_TEXT,
  playNoorReactionSound,
  speakArabic,
  updateAudioPreferences,
} from "@/lib/audio";
import { NOOR_STATES } from "@/lib/noor-states";
import { renderAt } from "./render-at";

describe("Unit 1 learning flow: writing canvas and voice recorder", () => {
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

    expect(await screen.findByRole("heading", { name: "سجّل صوتك وأعد سماعه" })).toBeInTheDocument();
    expect(
      screen.getByText(/التسجيل محفوظ مؤقتًا على جهازك فقط لإعادة السماع، ولا يُرفع إلى أي خادم/),
    ).toBeInTheDocument();
    expect(screen.getByText("التسجيل النموذجي MP3 قيد الإضافة")).toBeInTheDocument();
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

describe("Academic honesty on /assistant", () => {
  it("displays rule-based disclaimer and comparison card without claiming generative AI", async () => {
    renderAt("/assistant");

    expect(
      await screen.findByText("شفافية أكاديمية: مساعد قواعد محلي (ليس ذكاءً اصطناعيًا توليديًا)"),
    ).toBeInTheDocument();
    expect(screen.getByText("الحالي: مساعد قواعد محلي (مجاني)")).toBeInTheDocument();
    expect(screen.getByText("خيار مستقبلي: نموذج ذكاء اصطناعي (LLM)")).toBeInTheDocument();
  });
});

describe("MP3-only audio engine and 2D Noor states", () => {
  beforeEach(() => {
    updateAudioPreferences({ volume: 0.9, muted: false });
  });

  it("defines approved Unit 1 welcome MP3 path and exact transcript", () => {
    expect(NOOR_UNIT1_WELCOME_AUDIO_URL).toBe("/audio/noor-unit1-welcome.mp3");
    expect(NOOR_UNIT1_WELCOME_TEXT).toContain("مرحبًا يا أصدقائي، أنا نور");
    expect(NOOR_UNIT1_WELCOME_TEXT).toContain("أسرتنا الجميلة");
  });

  it("never falls back to synthetic speech or Web Speech API when no MP3 is provided", async () => {
    const unavailable = await speakArabic("كلمة بدون تسجيل");
    expect(unavailable.played).toBe(false);
    expect(unavailable.used).toBe("unavailable");

    updateAudioPreferences({ muted: true });
    const mutedResult = await speakArabic("أهلًا يا صديقي");
    expect(mutedResult.used).toBe("muted");
    expect(mutedResult.played).toBe(false);

    updateAudioPreferences({ muted: false, volume: 0.65 });
    render(<AudioControlsBar />);
    const muteBtn = screen.getByRole("button", { name: "كتم الصوت" });
    fireEvent.click(muteBtn);
    expect(getAudioPreferences().muted).toBe(true);
  });

  it("keeps all 16 2D Noor portraits valid and reaction sound calls safe no-ops", () => {
    expect(NOOR_STATES).toHaveLength(16);
    for (const state of NOOR_STATES) {
      expect(state.imageUrl).toMatch(/^\/assets\/noor-official\//);
      expect(() => playNoorReactionSound(state.id)).not.toThrow();
    }
  });
});
