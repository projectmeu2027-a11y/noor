import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  BookOpen,
  Box,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  MessageSquare,
  Music,
  RotateCcw,
  Sparkles,
  Timer,
  Volume2,
} from "lucide-react";

import { AudioControlsBar } from "@/components/noor/AudioControlsBar";
import { buttonStyles } from "@/components/noor/button-styles";
import { Mascot } from "@/components/noor/Mascot";
import { Noor3DCharacter, type Noor3DCharacterHandle } from "@/components/noor/Noor3DCharacter";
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

const OFFICIAL_REF_HERO = "/assets/aistudio/8371ac85-8ec9-4793-816b-236f34ea7b5a_bc909f91.png";
const OFFICIAL_REF_CLAY =
  "/assets/aistudio/image_b5018841-6dc7-4715-8211-e8be4af4c158_0.png_6fe93135.webp";
const OFFICIAL_REF_SHEET = "/assets/aistudio/WhatsApp_Image_2026-12-05_at_9.02.50_PM_477d9ccf.jpeg";

export function NoorMascotPreview() {
  const noor3dRef = useRef<Noor3DCharacterHandle | null>(null);
  const [activeState, setActiveState] = useState<NoorState>("greeting");
  const [dockOpen, setDockOpen] = useState(true);
  const [showProcedural3D, setShowProcedural3D] = useState(true);
  const [autoReturnToIdle, setAutoReturnToIdle] = useState(true);
  const [manualSpeaking, setManualSpeaking] = useState(false);
  const [audioSpeaking, setAudioSpeaking] = useState(false);
  const [reactionsEnabled, setReactionsEnabled] = useState(
    () => getAudioPreferences().reactionsEnabled,
  );

  const isTalking = manualSpeaking || audioSpeaking;

  useEffect(() => {
    setAudioSpeaking(getSpeechState().speaking);
    setReactionsEnabled(getAudioPreferences().reactionsEnabled);
    const unsubSpeech = subscribeSpeechState((s) => setAudioSpeaking(s.speaking));
    const unsubPrefs = subscribeAudioPreferences((p) => setReactionsEnabled(p.reactionsEnabled));
    return () => {
      unsubSpeech();
      unsubPrefs();
      stopSpeaking();
    };
  }, []);

  // Keep imperative speaking flag synced with manual toggle + live audio playback
  useEffect(() => {
    noor3dRef.current?.setSpeaking(manualSpeaking || audioSpeaking);
  }, [manualSpeaking, audioSpeaking, showProcedural3D]);

  const spec = getNoorStateSpec(activeState);
  const reactionLabel = NOOR_REACTION_LABELS[activeState];

  function selectState(next: NoorState) {
    setActiveState(next);
    noor3dRef.current?.setNoorState(next);
    playNoorReactionSound(next);
  }

  function handleToggleManualSpeaking() {
    const next = !manualSpeaking;
    setManualSpeaking(next);
    noor3dRef.current?.setSpeaking(next || audioSpeaking);
  }

  function handleResetCamera() {
    noor3dRef.current?.resetCamera();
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
      <NoticeBanner title="معاينة تفاصيل شخصية نور — قبل اعتمادها">
        تعرض هذه الصفحة <strong>نموذج نور ثلاثي الأبعاد الحقيقي المبني بـ Three.js</strong> بناءً على
        الزوايا السبع المرفقة (الأمام، الخلف، الجانبان، الأعلى، الأسفل، وزاوية ¾)، بأجزاء مستقلة
        الحركة (الرأس، الجسم، العينان والبؤبؤ والجفون، المنقار بجزئيه، الجناحان ذوو الثلاث
        طبقات، القدمان، شرابة القبعة المضلّعة، الذيل، والوشاح) لتجربة جميع الحالات الـ{" "}
        {toArabicDigits(NOOR_STATES.length)} مباشرةً. هذه نسخة منحوتة برمجيًا تقارب الصور المرجعية،
        وليست المجسم الأصلي الظاهر في صور Meshy؛ ولم تستبدل شخصية نور في بقية الصفحات.
      </NoticeBanner>

      {/* Main Live Stage: Interactive Three.js 3D Character by default, with 2D comparison toggle */}
      <Card className="overflow-hidden border-2 border-primary/25 p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary/45 px-5 py-3">
          <div>
            <p className="font-display text-xs font-bold text-primary">
              {showProcedural3D
                ? `نموذج Three.js التفاعلي (برمجي PBR) — ${toArabicDigits(NOOR_STATES.length)} حالة`
                : `الشخصية الرسمية ثنائية الأبعاد — ${toArabicDigits(NOOR_STATES.length)} حالة تفاعلية`}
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
              {audioSpeaking ? "نور تتحدث الآن…" : "استمع لهذه الحالة"}
            </button>
            <button
              type="button"
              aria-pressed={showProcedural3D}
              onClick={() => setShowProcedural3D((v) => !v)}
              className={buttonStyles({ variant: "outline", size: "sm" })}
            >
              {showProcedural3D ? (
                <>
                  <ImageIcon className="size-4" aria-hidden="true" />
                  مقارنة بالنسخة 2D
                </>
              ) : (
                <>
                  <Box className="size-4" aria-hidden="true" />
                  العودة إلى نموذج 3D
                </>
              )}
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
                  إظهار الحالات الـ {toArabicDigits(NOOR_STATES.length)}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Unobstructed Stage (zero blur overlays over the WebGL canvas) */}
        <div className="bg-gradient-hero p-5 sm:p-8">
          {showProcedural3D ? (
            <Noor3DCharacter
              ref={noor3dRef}
              state={activeState}
              speaking={isTalking}
              autoReturnToIdle={autoReturnToIdle}
              onStateChange={setActiveState}
              heightClassName="h-[24rem] sm:h-[29rem]"
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-5 py-4">
              <div className="relative flex items-center justify-center">
                <div
                  className="absolute -inset-4 rounded-full bg-card/70 blur-xl"
                  aria-hidden="true"
                />
                <Mascot
                  priority
                  state={activeState}
                  speaking={isTalking}
                  className="relative w-64 border-4 border-card sm:w-80"
                />
              </div>
              {isTalking && (
                <p className="inline-flex items-center gap-2 rounded-full bg-gold px-4 py-1.5 font-display text-sm font-black text-gold-foreground shadow-soft">
                  <Sparkles className="size-4" aria-hidden="true" />
                  نور تتحدّث إليك الآن…
                </p>
              )}
            </div>
          )}

          <p className="mt-5 text-center font-display text-lg font-extrabold text-foreground">
            «{spec.sampleSpeech}»
          </p>
          <p className="mt-1 text-center text-sm text-muted-foreground">
            تُفعَّل تلقائيًا: {spec.trigger}
          </p>
        </div>

        {/* Collapsible Unified Bottom Control Dock */}
        {dockOpen && (
          <div className="space-y-4 border-t border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-pressed={manualSpeaking}
                  onClick={handleToggleManualSpeaking}
                  className={buttonStyles({
                    variant: manualSpeaking ? "gold" : "soft",
                    size: "sm",
                  })}
                >
                  <MessageSquare className="size-4" aria-hidden="true" />
                  {manualSpeaking ? "إيقاف حركة المنقار" : "تجربة حركة المنقار (تحدّث)"}
                </button>
                <button
                  type="button"
                  aria-pressed={autoReturnToIdle}
                  onClick={() => setAutoReturnToIdle((v) => !v)}
                  className={buttonStyles({
                    variant: autoReturnToIdle ? "soft" : "outline",
                    size: "sm",
                  })}
                >
                  <Timer className="size-4" aria-hidden="true" />
                  {autoReturnToIdle
                    ? "العودة التلقائية لـ idle: مفعّلة"
                    : "العودة التلقائية: متوقفة"}
                </button>
                {showProcedural3D && (
                  <button
                    type="button"
                    onClick={handleResetCamera}
                    className={buttonStyles({ variant: "outline", size: "sm" })}
                  >
                    <RotateCcw className="size-4" aria-hidden="true" />
                    إعادة ضبط الكاميرا
                  </button>
                )}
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

            <div className="space-y-2">
              <p className="font-display text-sm font-bold text-foreground">
                جرّب جميع حالات نور ({toArabicDigits(NOOR_STATES.length)} حالة):
              </p>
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
          </div>
        )}
      </Card>

      {/* Arabic Female Voice Lab & Audition of the 5 Sentences */}
      <VoiceLabCard />

      {/* Reference Sheets Confirmation */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col items-center justify-between gap-5 text-center">
          <div>
            <p className="font-display text-sm font-bold text-muted-foreground">
              مفعّلة الآن في جميع الصفحات
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-foreground">
              أيقونة نور الرسمية (2D)
            </h2>
          </div>

          <div className="flex min-h-60 w-full flex-wrap items-center justify-center gap-4 rounded-3xl bg-secondary/60 p-6">
            <Mascot priority className="w-32 sm:w-36" />
            <Mascot state="happy" className="w-24 sm:w-28" />
            <Mascot state="celebrate" className="w-24 sm:w-28" />
          </div>

          <p className="text-sm text-muted-foreground">
            مستخرجة مباشرةً بدقة عالية من الصورتين المرجعيتين المرفقتين (قبعة التخرج، الشرابة
            الذهبية، النظارات البنفسجية، الوشاح، وحقيبة الكتاب).
          </p>
        </Card>

        <Card className="space-y-4">
          <div className="text-center">
            <p className="font-display text-sm font-bold text-primary">المصدر الرسمي المعتمد</p>
            <h2 className="mt-1 text-2xl font-extrabold text-foreground">
              الصورتان المرجعيتان لشخصية نور
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <figure className="overflow-hidden rounded-2xl border border-border bg-secondary/30 p-2">
              <img
                src={OFFICIAL_REF_HERO}
                alt="الصورة المرجعية التفصيلية المعتمدة لشخصية نور ثلاثية الأبعاد"
                className="aspect-square w-full rounded-xl object-cover"
              />
              <figcaption className="mt-2 text-center text-xs font-bold text-muted-foreground">
                المرجع التفصيلي (3D)
              </figcaption>
            </figure>
            <figure className="overflow-hidden rounded-2xl border border-border bg-secondary/30 p-2">
              <img
                src={OFFICIAL_REF_CLAY}
                alt="المرجع الرسمي الأول لنور بأربع تعبيرات ثلاثية الأبعاد"
                className="aspect-square w-full rounded-xl object-cover"
              />
              <figcaption className="mt-2 text-center text-xs font-bold text-muted-foreground">
                تعبيرات الوجه الأربعة
              </figcaption>
            </figure>
            <figure className="overflow-hidden rounded-2xl border border-border bg-secondary/30 p-2">
              <img
                src={OFFICIAL_REF_SHEET}
                alt="ورقة تصميم شخصية نور الرسمية مع الحقيبة والوضعيات"
                className="aspect-square w-full rounded-xl object-cover"
              />
              <figcaption className="mt-2 text-center text-xs font-bold text-muted-foreground">
                ورقة التصميم والوضعيات
              </figcaption>
            </figure>
          </div>
        </Card>
      </div>

      <Card className="bg-gradient-hero">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="max-w-2xl">
            <h3 className="flex items-center gap-2 text-xl font-extrabold text-foreground">
              <Sparkles className="size-5 text-primary" aria-hidden="true" />
              ملاحظة تقنية صادقة
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              أُعيد نحت النموذج التفاعلي أعلاه برمجيًا داخل Three.js اعتمادًا على الصور المرفقة،
              مع وجه قلبي متصل وريش بارز وطبقات للظهر والأجنحة وخيوط للشرابة — وهو{" "}
              <strong>ليس ملف المجسم الأصلي من Meshy ولا نسخة مطابقة تمامًا</strong>.
              لإظهار المجسم نفسه الموجود في صورك بكل تفاصيله، أرفق ملف <code>.glb</code> الأصلي
              بدل صور الشاشة. تفاصيل الجوانب المخفية هنا إعادة تشكيل تقريبية من الصور.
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
