import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Music,
  Sparkles,
  Volume2,
} from "lucide-react";

import { AudioControlsBar } from "@/components/noor/AudioControlsBar";
import { buttonStyles } from "@/components/noor/button-styles";
import { Mascot } from "@/components/noor/Mascot";
import { Noor3DCharacter } from "@/components/noor/Noor3DCharacter";
import { Card, NoticeBanner } from "@/components/noor/ui-bits";
import { VoiceLabCard } from "@/components/noor/VoiceLabCard";
import { toArabicDigits } from "@/lib/arabic";
import {
  getAudioPreferences,
  getSpeechState,
  NOOR_REACTION_LABELS,
  playNoorReactionSound,
  speakArabic,
  stopSpeaking,
  subscribeAudioPreferences,
  subscribeSpeechState,
  updateAudioPreferences,
} from "@/lib/audio";
import { getNoorStateSpec, NOOR_STATES, type NoorState } from "@/lib/noor-states";

const OFFICIAL_REF_CLAY =
  "/assets/aistudio/image_b5018841-6dc7-4715-8211-e8be4af4c158_0.png_6fe93135.webp";
const OFFICIAL_REF_SHEET = "/assets/aistudio/WhatsApp_Image_2026-12-05_at_9.02.50_PM_477d9ccf.jpeg";

export function NoorMascotPreview() {
  const [activeState, setActiveState] = useState<NoorState>("greeting");
  const [dockOpen, setDockOpen] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [reactionsEnabled, setReactionsEnabled] = useState(
    () => getAudioPreferences().reactionsEnabled,
  );

  useEffect(() => {
    setSpeaking(getSpeechState().speaking);
    setReactionsEnabled(getAudioPreferences().reactionsEnabled);
    const unsubSpeech = subscribeSpeechState((s) => setSpeaking(s.speaking));
    const unsubPrefs = subscribeAudioPreferences((p) => setReactionsEnabled(p.reactionsEnabled));
    return () => {
      unsubSpeech();
      unsubPrefs();
      stopSpeaking();
    };
  }, []);

  const spec = getNoorStateSpec(activeState);
  const reactionLabel = NOOR_REACTION_LABELS[activeState];

  function selectState(next: NoorState) {
    setActiveState(next);
    playNoorReactionSound(next);
  }

  function speakCurrentState() {
    void speakArabic(spec.sampleSpeech, { force: true });
  }

  function toggleReactions() {
    const next = !reactionsEnabled;
    setReactionsEnabled(next);
    updateAudioPreferences({ reactionsEnabled: next });
  }

  return (
    <div className="space-y-8">
      <NoticeBanner title="استوديو الشخصية الرسمية الموحّدة لنور">
        تم توحيد جميع صفحات المنصة على هوية البومة البنفسجية والبيضاء الرسمية نفسها (مكوّن{" "}
        <code dir="ltr">Mascot</code> الخفيف للواجهات والأيقونة، ومكوّن{" "}
        <code dir="ltr">Noor3DCharacter</code> التفاعلي هنا وفي الألعاب)، وحُذفت الصور الأربع
        المكررة/المتعارضة. يمكنك تجربة الحالات الـ {toArabicDigits(NOOR_STATES.length)} مع أصوات
        الرياكشن ومختبر الصوت العربي.
      </NoticeBanner>

      {/* Main Live 3D Stage with Collapsible Bottom Dock */}
      <Card className="overflow-hidden border-2 border-primary/25 p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary/45 px-5 py-3">
          <div>
            <p className="font-display text-xs font-bold text-primary">
              نموذج 3D برمجي تفاعلي (Three.js PBR — ليس ملف GLB) · اسحب للتدوير ٣٦٠°
            </p>
            <h2 className="text-xl font-extrabold text-foreground">
              نور الرسمية: {spec.label} ({spec.english})
            </h2>
            <p className="mt-0.5 text-xs font-bold text-muted-foreground">
              صوت الرياكشن: {reactionLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => playNoorReactionSound(activeState, true)}
              className={buttonStyles({ variant: "gold", size: "sm" })}
            >
              <Music aria-hidden="true" />
              اسمع صوت الرياكشن
            </button>
            <button
              type="button"
              onClick={speakCurrentState}
              className={buttonStyles({ variant: "primary", size: "sm" })}
            >
              <Volume2 aria-hidden="true" />
              {speaking ? "نور تتحدث الآن…" : "استمع لهذه الحالة"}
            </button>
            <button
              type="button"
              onClick={() => setDockOpen((v) => !v)}
              aria-expanded={dockOpen}
              className={buttonStyles({ variant: "outline", size: "sm" })}
            >
              {dockOpen ? (
                <>
                  <ChevronDown aria-hidden="true" />
                  إخفاء لوحة الحالات
                </>
              ) : (
                <>
                  <ChevronUp aria-hidden="true" />
                  إظهار الحالات الـ {toArabicDigits(16)}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Unobstructed 3D Viewport */}
        <div className="bg-secondary/20 p-4 sm:p-6">
          <Noor3DCharacter
            state={activeState}
            speaking={speaking}
            heightClassName="h-[25rem] sm:h-[30rem]"
          />
          <p className="mt-3 text-center font-display text-base font-bold text-foreground">
            «{spec.sampleSpeech}»
          </p>
          <p className="mt-1 text-center text-sm text-muted-foreground">
            تُفعَّل تلقائيًا: {spec.trigger}
          </p>
        </div>

        {/* Unified Bottom Control Dock */}
        {dockOpen && (
          <div className="space-y-4 border-t border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <p className="font-display text-sm font-bold text-foreground">
                  جرّب جميع حالات نور ({toArabicDigits(NOOR_STATES.length)} حالة):
                </p>
                <button
                  type="button"
                  aria-pressed={reactionsEnabled}
                  onClick={toggleReactions}
                  className={buttonStyles({
                    variant: reactionsEnabled ? "soft" : "outline",
                    size: "sm",
                  })}
                >
                  <Music className="size-4" aria-hidden="true" />
                  {reactionsEnabled ? "أصوات الرياكشن: مفعّلة" : "أصوات الرياكشن: متوقفة"}
                </button>
              </div>
              <AudioControlsBar replayText={spec.sampleSpeech} compact />
            </div>

            <div className="flex flex-wrap gap-2" role="group" aria-label="حالات شخصية نور">
              {NOOR_STATES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={activeState === item.id}
                  onClick={() => selectState(item.id)}
                  className={buttonStyles({
                    variant: activeState === item.id ? "primary" : "soft",
                    size: "sm",
                  })}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* Arabic Female Voice Lab & Audition of the 5 Sentences */}
      <VoiceLabCard />

      {/* Unified Identity Check: Lightweight 2D Icon + Official Reference Sheets */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col items-center justify-between gap-5 text-center">
          <div>
            <p className="font-display text-sm font-bold text-muted-foreground">
              النسخة الخفيفة للهاتف والترويسة
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-foreground">
              أيقونة نور الرسمية (2D)
            </h2>
          </div>

          <div className="flex min-h-60 w-full items-center justify-center rounded-3xl bg-secondary/60 p-6">
            <Mascot priority float className="w-40 sm:w-48" />
          </div>

          <p className="text-sm text-muted-foreground">
            نفس الهوية الرسمية للبومة البنفسجية والبيضاء (قبعة التخرج، الشرابة الذهبية، النظارات
            البنفسجية، الوشاح، والمنقار والأرجل الصفراء) تُعرض عبر <code dir="ltr">Mascot</code>{" "}
            كبديل سريع وخفيف عند عدم تفعيل العرض ثلاثي الأبعاد.
          </p>
        </Card>

        <Card className="space-y-4">
          <div className="text-center">
            <p className="font-display text-sm font-bold text-primary">المرجع الرسمي المعتمد</p>
            <h2 className="mt-1 text-2xl font-extrabold text-foreground">
              الصورتان المرجعيتان لشخصية نور
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <figure className="overflow-hidden rounded-2xl border border-border bg-secondary/30 p-2">
              <img
                src={OFFICIAL_REF_CLAY}
                alt="المرجع الرسمي الأول لنور بأربع تعبيرات ثلاثية الأبعاد"
                className="aspect-square w-full rounded-xl object-cover"
              />
              <figcaption className="mt-2 text-center text-xs font-bold text-muted-foreground">
                تعبيرات الوجه الأربعة (مرجع 3D)
              </figcaption>
            </figure>
            <figure className="overflow-hidden rounded-2xl border border-border bg-secondary/30 p-2">
              <img
                src={OFFICIAL_REF_SHEET}
                alt="ورقة تصميم شخصية نور الرسمية مع الحقيبة والوضعيات"
                className="aspect-square w-full rounded-xl object-cover"
              />
              <figcaption className="mt-2 text-center text-xs font-bold text-muted-foreground">
                ورقة التصميم والحقيبة والوضعيات
              </figcaption>
            </figure>
          </div>
        </Card>
      </div>

      {/* Honest Technical Note on 3D Production Pipeline */}
      <Card className="bg-gradient-hero">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="max-w-2xl">
            <h3 className="flex items-center gap-2 text-xl font-extrabold text-foreground">
              <Sparkles className="size-5 text-primary" aria-hidden="true" />
              ملاحظة تقنية صادقة حول نموذج 3D
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              النموذج أعلاه مُنشأ برمجيًا بالكامل بـ Three.js من أشكال هندسية ومواد PBR (مجاني، سريع
              التحميل، يدعم الـ 16 حالة والرمش والتنفس وتحريك الأجنحة ومزامنة المنقار مع الصوت، ولا
              يدّعي وجود ملف GLB أو Rig خارجي). إذا رغبت لاحقًا بنموذج منحوت عالي التفصيل بصيغة GLB،
              يمكن إنتاجه في Blender أو بأداة توليد 3D مدفوعة ثم استيراده إلى هذا المشهد نفسه.
            </p>
          </div>
          <Link to="/letters" className={buttonStyles({ size: "md" })}>
            <BookOpen aria-hidden="true" />
            جرّب محرك الحروف
            <ArrowLeft aria-hidden="true" />
          </Link>
        </div>
      </Card>
    </div>
  );
}
