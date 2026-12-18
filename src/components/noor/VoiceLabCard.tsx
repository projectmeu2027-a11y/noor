import { useEffect, useState } from "react";
import { Info, RefreshCw, Volume2 } from "lucide-react";

import { AudioControlsBar } from "@/components/noor/AudioControlsBar";
import { buttonStyles } from "@/components/noor/button-styles";
import { Card } from "@/components/noor/ui-bits";
import { toArabicDigits } from "@/lib/arabic";
import {
  getAudioPreferences,
  isSpeechSupported,
  listArabicVoices,
  speakArabic,
  subscribeAudioPreferences,
  updateAudioPreferences,
  VOICE_TEST_SENTENCES,
  type ArabicVoiceInfo,
} from "@/lib/audio";

export function VoiceLabCard() {
  const [voices, setVoices] = useState<ArabicVoiceInfo[]>([]);
  const [prefs, setPrefs] = useState(() => getAudioPreferences());
  const [lastStatus, setLastStatus] = useState<string>("");
  const supported = isSpeechSupported();

  function refreshVoices() {
    setVoices(listArabicVoices());
  }

  useEffect(() => {
    setPrefs(getAudioPreferences());
    refreshVoices();
    const unsub = subscribeAudioPreferences(setPrefs);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.addEventListener?.("voiceschanged", refreshVoices);
    }
    return () => {
      unsub();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.removeEventListener?.("voiceschanged", refreshVoices);
      }
    };
  }, []);

  async function audition(sentence: string) {
    setLastStatus("جارٍ التشغيل…");
    const result = await speakArabic(sentence, { force: true });
    if (result.used === "muted") {
      setLastStatus("الصوت مكتوم حاليًا — ألغِ الكتم للتجربة.");
    } else if (result.used === "unavailable") {
      setLastStatus("المتصفح لا يدعم النطق العربي التلقائي.");
    } else if (result.voiceName) {
      setLastStatus(`تم التشغيل باستخدام صوت المتصفح: ${result.voiceName}`);
    } else {
      setLastStatus("تم إرسال الجملة لنطق المتصفح الافتراضي (ar-JO).");
    }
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
            جرّب الأصوات العربية المتوفرة فعليًا على جهازك واستمع للجمل التعليمية الخمس مع مزامنة
            منقار نور في الأعلى.
          </p>
        </div>
        <AudioControlsBar compact />
      </div>

      {/* Detected Browser Arabic Voices */}
      <div className="rounded-3xl border border-border bg-secondary/35 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-display text-sm font-bold text-foreground">
              الأصوات العربية المكتشفة في متصفحك ({toArabicDigits(voices.length)})
            </p>
            <p className="text-xs text-muted-foreground">
              تنبيه صادق: متصفح الويب لا يصرّح دائمًا بجنس الصوت؛ نميّز الأسماء النسائية المعروفة
              تقديريًا فقط، ولا نضمن تطابق الصوت بين جميع الأجهزة.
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
            ar-JO عند الضغط).
          </p>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label
              className="font-display text-sm font-bold text-foreground"
              htmlFor="noor-voice-select"
            >
              اختر الصوت للتجربة:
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

      {/* Honest Comparison of Arabic Female Voice Options & Costs */}
      <div className="rounded-3xl border border-border bg-accent/55 p-4">
        <h3 className="flex items-center gap-2 font-display text-base font-extrabold text-accent-foreground">
          <Info className="size-5 text-primary" aria-hidden="true" />
          مقارنة خيارات الصوت النسائي العربي الطبيعي (بدون أي خدمة مدفوعة مفعّلة حاليًا)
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
                  التكلفة والاعتماد
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border">
                <td className="py-2.5 font-bold text-foreground">Web Speech (الحالي)</td>
                <td className="py-2.5 text-foreground">
                  متوسطة إلى جيدة حسب المتصفح (ممتاز على Edge مع صوت ar-JO-SanaNeural)
                </td>
                <td className="py-2.5 text-foreground">مجاني بالكامل — بدون API</td>
              </tr>
              <tr className="border-b border-border">
                <td className="py-2.5 font-bold text-foreground">تسجيلات بشرية أصلية (MP3)</td>
                <td className="py-2.5 text-foreground">أعلى طبيعية ودفء وتشكيل مضمون ١٠٠٪</td>
                <td className="py-2.5 text-foreground">
                  مجاني عند التسجيل الذاتي — يدعمها النظام عبر <code dir="ltr">audioUrl</code>
                </td>
              </tr>
              <tr>
                <td className="py-2.5 font-bold text-foreground">
                  Neural TTS خارجي (Azure / Google / ElevenLabs)
                </td>
                <td className="py-2.5 text-foreground">طبيعية جدًا وموحدة على كل الأجهزة</td>
                <td className="py-2.5 text-foreground">
                  مدفوع حسب عدد الأحرف ويحتاج مفتاح خادم سري — غير مفعّل بانتظار موافقتك
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </Card>
  );
}
