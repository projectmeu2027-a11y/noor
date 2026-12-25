import { useEffect, useState } from "react";
import { Info, RefreshCw, Sparkles, Volume2 } from "lucide-react";

import { AudioControlsBar } from "@/components/noor/AudioControlsBar";
import { buttonStyles } from "@/components/noor/button-styles";
import { Card } from "@/components/noor/ui-bits";
import { toArabicDigits } from "@/lib/arabic";
import {
  getAudioPreferences,
  getNeuralTtsStatus,
  isSpeechSupported,
  listArabicVoices,
  speakArabic,
  subscribeAudioPreferences,
  subscribeNeuralTtsStatus,
  updateAudioPreferences,
  VOICE_TEST_SENTENCES,
  type ArabicVoiceInfo,
  type NeuralTtsStatus,
  type NoorNeuralVoice,
} from "@/lib/audio";
import { getNoorTtsAvailability } from "@/lib/noor-tts.functions";

export function VoiceLabCard() {
  const [voices, setVoices] = useState<ArabicVoiceInfo[]>([]);
  const [prefs, setPrefs] = useState(() => getAudioPreferences());
  const [lastStatus, setLastStatus] = useState<string>("");
  const [neuralStatus, setNeuralStatus] = useState<{ status: NeuralTtsStatus; message: string }>(
    () => getNeuralTtsStatus(),
  );
  const [checkingKey, setCheckingKey] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [supported, setSupported] = useState(false);

  function refreshVoices() {
    setVoices(listArabicVoices());
  }

  useEffect(() => {
    setSupported(isSpeechSupported());
    setPrefs(getAudioPreferences());
    setNeuralStatus(getNeuralTtsStatus());
    refreshVoices();
    const unsubPrefs = subscribeAudioPreferences(setPrefs);
    const unsubNeural = subscribeNeuralTtsStatus(setNeuralStatus);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.addEventListener?.("voiceschanged", refreshVoices);
    }
    return () => {
      unsubPrefs();
      unsubNeural();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.removeEventListener?.("voiceschanged", refreshVoices);
      }
    };
  }, []);

  useEffect(() => {
    // Skip server ping in jsdom/unit tests unless real HTTP origin is active
    if (typeof window === "undefined" || window.location.hostname === "localhost") {
      if (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent)) return;
    }
    let cancelled = false;
    setCheckingKey(true);
    void getNoorTtsAvailability()
      .then((res) => {
        if (cancelled) return;
        setNeuralStatus(
          res.configured
            ? { status: "ready", message: "" }
            : {
                status: "missing_key",
                message:
                  "لتفعيل الصوت النسائي العربي الطبيعي البشري عبر الخادم، أضف GEMINI_API_KEY في لوحة الإعدادات والأسرار (Settings > Secrets). يعمل الآن صوت المتصفح كبديل مؤقت.",
              },
        );
      })
      .catch(() => {
        // Leave unknown gracefully
      })
      .finally(() => {
        if (!cancelled) setCheckingKey(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function audition(sentence: string) {
    setIsGenerating(true);
    setLastStatus("جارٍ تجهيز صوت نور…");
    try {
      const result = await speakArabic(sentence, { force: true });
      if (result.used === "muted") {
        setLastStatus("الصوت مكتوم حاليًا — ألغِ الكتم للتجربة.");
      } else if (result.used === "gemini-tts") {
        setLastStatus(`تم التشغيل بالصوت النسائي الطبيعي: ${result.voiceName ?? "نور"}`);
      } else if (result.used === "unavailable") {
        setLastStatus(result.notice ?? "المتصفح لا يدعم النطق العربي التلقائي.");
      } else if (result.voiceName) {
        setLastStatus(
          `تم التشغيل بصوت المتصفح (${result.voiceName})${result.notice ? ` — ${result.notice}` : ""}`,
        );
      } else {
        setLastStatus(
          `تم إرسال الجملة لنطق المتصفح الافتراضي (ar-JO)${result.notice ? ` — ${result.notice}` : ""}`,
        );
      }
    } finally {
      setIsGenerating(false);
    }
  }

  function pickNeuralVoice(voice: NoorNeuralVoice) {
    updateAudioPreferences({ neuralVoice: voice, ttsEngine: "auto" });
  }

  return (
    <Card className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-extrabold text-foreground">
            <Volume2 className="size-6 text-primary" aria-hidden="true" />
            مختبر صوت نور العربي ({toArabicDigits(5)} جمل اختبارية)
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            صوت أنثوي عربي فصيح ودافئ (معلمة صف أول) عبر محرك النطق الطبيعي على الخادم، مع حفظ
            تلقائي مؤقت لكل جملة وتبديل سلس لصوت المتصفح عند عدم توفر الاتصال.
          </p>
        </div>
        <AudioControlsBar compact />
      </div>

      {/* Natural Female Arabic Voice Selector (Server-Side Gemini TTS) */}
      <div className="space-y-3 rounded-3xl border-2 border-primary/25 bg-gradient-hero p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 font-display text-base font-extrabold text-foreground">
              <Sparkles className="size-5 text-primary" aria-hidden="true" />
              صوت نور النسائي العربي الطبيعي (خادمي — Gemini 3.8 TTS)
            </p>
            <p className="mt-1 text-xs font-bold text-muted-foreground">
              {checkingKey
                ? "جارٍ فحص جاهزية خدمة الصوت الطبيعي…"
                : neuralStatus.status === "ready"
                  ? "متصل وجاهز: تُولَّد الجمل العربية بصوت أنثوي طبيعي دافئ من الخادم مباشرة."
                  : neuralStatus.status === "missing_key"
                    ? neuralStatus.message
                    : "يُجرَّب الصوت الطبيعي أولًا على الخادم، وعند التعذّر ينتقل تلقائيًا لصوت المتصفح."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="اختيار نبرة صوت نور">
            <button
              type="button"
              aria-pressed={prefs.neuralVoice === "Kore" && prefs.ttsEngine !== "browser"}
              onClick={() => pickNeuralVoice("Kore")}
              className={buttonStyles({
                variant:
                  prefs.neuralVoice === "Kore" && prefs.ttsEngine !== "browser"
                    ? "primary"
                    : "soft",
                size: "sm",
              })}
            >
              معلمة دافئة (Kore)
            </button>
            <button
              type="button"
              aria-pressed={prefs.neuralVoice === "Zephyr" && prefs.ttsEngine !== "browser"}
              onClick={() => pickNeuralVoice("Zephyr")}
              className={buttonStyles({
                variant:
                  prefs.neuralVoice === "Zephyr" && prefs.ttsEngine !== "browser"
                    ? "primary"
                    : "soft",
                size: "sm",
              })}
            >
              نبرة لطيفة ومشرقة (Zephyr)
            </button>
            <button
              type="button"
              aria-pressed={prefs.ttsEngine === "browser"}
              onClick={() => updateAudioPreferences({ ttsEngine: "browser" })}
              className={buttonStyles({
                variant: prefs.ttsEngine === "browser" ? "gold" : "outline",
                size: "sm",
              })}
            >
              صوت المتصفح فقط
            </button>
          </div>
        </div>
      </div>

      {/* The 5 Requested Audition Sentences */}
      <div className="space-y-2.5">
        <p className="font-display text-sm font-bold text-foreground">
          اختبر الجمل العربية التعليمية الخمس:
        </p>
        {VOICE_TEST_SENTENCES.map((sentence, idx) => (
          <div
            key={sentence}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3"
          >
            <p className="min-w-0 flex-1 text-base font-bold text-foreground">
              {toArabicDigits(idx + 1)}. «{sentence}»
            </p>
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => void audition(sentence)}
              className={buttonStyles({ variant: "soft", size: "sm" })}
            >
              <Volume2 className="size-4" aria-hidden="true" />
              تشغيل
            </button>
          </div>
        ))}
        {lastStatus && (
          <p role="status" className="text-sm font-bold text-primary">
            {lastStatus}
          </p>
        )}
      </div>

      {/* Detected Browser Arabic Voices (Fallback) */}
      <div className="rounded-3xl border border-border bg-secondary/35 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-display text-sm font-bold text-foreground">
              بديل المتصفح المحلي — الأصوات العربية المكتشفة ({toArabicDigits(voices.length)})
            </p>
            <p className="text-xs text-muted-foreground">
              يُستخدم تلقائيًا فقط إذا لم تتوفر خدمة الصوت الطبيعي أو كان الجهاز دون اتصال.
            </p>
          </div>
          <button
            type="button"
            onClick={refreshVoices}
            className={buttonStyles({ variant: "outline", size: "sm" })}
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            تحديث القائمة
          </button>
        </div>

        {!supported ? (
          <p className="mt-3 text-sm font-bold text-destructive">
            المتصفح الحالي لا يدعم Web Speech API.
          </p>
        ) : voices.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            لم يُكتشف صوت عربي محلي بعد في هذا المتصفح (سيحاول النظام استخدام النطق العربي الافتراضي
            ar-JO كبديل عند الحاجة).
          </p>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label
              className="font-display text-sm font-bold text-foreground"
              htmlFor="noor-voice-select"
            >
              اختر صوت المتصفح الاحتياطي:
            </label>
            <select
              id="noor-voice-select"
              value={prefs.preferredVoiceURI ?? ""}
              onChange={(e) =>
                updateAudioPreferences({ preferredVoiceURI: e.target.value || null })
              }
              className="min-h-11 max-w-full rounded-2xl border-2 border-input bg-card px-4 text-sm font-bold text-foreground"
            >
              <option value="">اختيار تلقائي (الأفضل عربيًا وأنثويًا إن وُجد)</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                  {v.genderHint === "female-hint" ? " — اسم أنثوي محتمل" : " — جنس غير محدد"}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Honest Comparison Table */}
      <div className="rounded-3xl border border-border bg-accent/55 p-4">
        <h3 className="flex items-center gap-2 font-display text-base font-extrabold text-accent-foreground">
          <Info className="size-5 text-primary" aria-hidden="true" />
          مقارنة خيارات الصوت النسائي العربي الطبيعي
        </h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[32rem] text-start text-sm">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th scope="col" className="py-2 text-start font-bold">
                  الخيار
                </th>
                <th scope="col" className="py-2 text-start font-bold">
                  جودة العربية
                </th>
                <th scope="col" className="py-2 text-start font-bold">
                  الحالة الحالية
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border">
                <td className="py-2.5 font-bold text-foreground">
                  Gemini 3.8 TTS الخادمي (الأساسي)
                </td>
                <td className="py-2.5 text-foreground">
                  صوت أنثوي طبيعي دافئ وفصيح وموحّد على كل الأجهزة
                </td>
                <td className="py-2.5 text-foreground">
                  مربوط خادميًا وآمن — يعمل فور توفر <code dir="ltr">GEMINI_API_KEY</code> في
                  الإعدادات
                </td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2.5 font-bold text-foreground">تسجيلات بشرية أصلية (MP3)</td>
                <td className="py-2.5 text-foreground">أعلى طبيعية ودفء وتشكيل مضمون ١٠٠٪</td>
                <td className="py-2.5 text-foreground">
                  يدعمها النظام مباشرة عبر <code dir="ltr">audioUrl</code>
                </td>
              </tr>
              <tr>
                <td className="py-2.5 font-bold text-foreground">Web Speech (البديل الاحتياطي)</td>
                <td className="py-2.5 text-foreground">متوسطة إلى جيدة حسب المتصفح</td>
                <td className="py-2.5 text-foreground">مجاني بالكامل ويعمل تلقائيًا كاحتياطي</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </Card>
  );
}
