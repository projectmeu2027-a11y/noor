import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Lock, Play, Sparkles, Volume2 } from "lucide-react";

import { AppShell } from "@/components/noor/AppShell";
import { AudioControlsBar } from "@/components/noor/AudioControlsBar";
import { buttonStyles } from "@/components/noor/button-styles";
import { LiveLearningCatalog } from "@/components/noor/LiveLearning";
import { Mascot } from "@/components/noor/Mascot";
import { NoorVoiceButton } from "@/components/noor/NoorVoiceButton";
import { Card, NoticeBanner, PageHeader, Stars } from "@/components/noor/ui-bits";
import { toArabicDigits } from "@/lib/arabic";
import { stopAudio } from "@/lib/audio";
import { useAuth } from "@/lib/auth-context";
import { getNoorVoiceClip } from "@/lib/noor-voice-registry";
import { curriculumUnits } from "@/lib/curriculum";
import { isLessonLocked } from "@/lib/lesson-access";
import { lessons } from "@/lib/placeholder-data";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/journey")({
  head: () => ({
    meta: pageMeta(
      "رحلة الوحدة الأولى: أسرتي",
      "مسار التعلّم في منصة نور للوحدة الأولى «أسرتي» من كتاب الصف الأول الأساسي.",
    ),
  }),
  component: JourneyPage,
});

function JourneyPage() {
  const { user, isLoading } = useAuth();
  const unit1 = curriculumUnits[0];

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, []);

  return (
    <AppShell>
      <PageHeader
        title="رحلة التعلّم — وحدة أسرتي"
        subtitle="اتبع الطريق مع نور داخل الوحدة الأولى «أسرتي» وافتح درسًا جديدًا كلما أنهيت درسًا."
        aside={<Mascot priority className="w-24 sm:w-32" />}
      />

      <Card className="mb-8 border-2 border-primary/20 bg-gradient-hero">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 font-display text-sm font-bold text-primary">
              <Volume2 className="size-4" aria-hidden="true" />
              رسالة الترحيب بالرحلة (MP3)
            </p>
            <p className="mt-2 text-base font-medium text-foreground">
              «{getNoorVoiceClip("unit1_topic").text}»
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <AudioControlsBar clipId="unit1_topic" playLabel="استمع إلى نور" />
            <NoorVoiceButton clipId="lets_go" label="هيا بنا!" variant="gold" />
          </div>
        </div>
      </Card>

      {isLoading ? (
        <p role="status">جارٍ التحقق من حسابك…</p>
      ) : user ? (
        <LiveLearningCatalog key={user.id} userId={user.id} />
      ) : (
        <div className="space-y-10">
          <ol className="relative mx-auto max-w-md">
            {lessons.map((lesson, i) => {
              const locked = isLessonLocked(lesson);
              const node = (
                <span
                  className={cn(
                    "flex size-20 items-center justify-center rounded-full border-4 border-card",
                    lesson.status === "completed" &&
                      "bg-success text-success-foreground shadow-soft",
                    lesson.status === "current" &&
                      "bg-gradient-gold text-gold-foreground shadow-pop-gold",
                    locked && "bg-muted text-muted-foreground",
                  )}
                >
                  {lesson.status === "completed" && <Check className="size-9" aria-hidden="true" />}
                  {lesson.status === "current" && <Play className="size-9" aria-hidden="true" />}
                  {locked && <Lock className="size-8" aria-hidden="true" />}
                </span>
              );
              const label = (
                <span className="min-w-0 rounded-2xl bg-card px-4 py-2 text-start shadow-soft">
                  <span className="block font-display font-bold text-foreground">
                    {lesson.title}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {lesson.status === "completed" && "أنهيته"}
                    {lesson.status === "current" && "درسك الآن"}
                    {locked && "مقفل"}
                  </span>
                  {lesson.status === "completed" && <Stars count={lesson.stars} />}
                </span>
              );
              const rowClass = cn(
                "relative flex items-center gap-4 rounded-3xl py-4",
                i % 2 === 0 ? "ps-4 sm:ps-10" : "flex-row-reverse pe-4 sm:pe-10",
              );
              return (
                <li key={lesson.id}>
                  {locked ? (
                    <div className={rowClass}>
                      {node}
                      {label}
                    </div>
                  ) : (
                    <Link
                      to="/lessons/$lessonId"
                      params={{ lessonId: lesson.id }}
                      className={cn(
                        rowClass,
                        "transition-transform duration-200 hover:scale-[1.03] focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                      )}
                    >
                      {node}
                      {label}
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>

          {unit1 && (
            <section aria-labelledby="journey-unit1-title" className="space-y-4">
              <NoticeBanner title="نطاق النسخة النهائية: الوحدة الأولى «أسرتي» فقط">
                تم اعتماد الوحدة الأولى «أسرتي» ({toArabicDigits(unit1.items.length)} عناصر من فهرس
                الكتاب المدرسي) في هذه النسخة، وإخفاء الوحدات الأخرى عن تجربة الطفل.
              </NoticeBanner>
              <h2 id="journey-unit1-title" className="text-2xl font-extrabold text-foreground">
                محطة الوحدة الأولى: {unit1.title}
              </h2>
              <Card className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-gradient-gold font-display text-2xl font-black text-gold-foreground">
                    {toArabicDigits(unit1.order)}
                  </span>
                  <div>
                    <h3 className="font-display text-xl font-extrabold text-foreground">
                      الوحدة الأولى: {unit1.title}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {toArabicDigits(unit1.items.length)} عناصر (ص{" "}
                      {toArabicDigits(unit1.firstPage)}–{toArabicDigits(24)}) · بانتظار PDF الأصلي
                    </p>
                  </div>
                </div>
                <Link to="/lessons" className={buttonStyles({ variant: "soft", size: "md" })}>
                  <Sparkles className="size-4" aria-hidden="true" />
                  عرض دروس الوحدة الأولى
                </Link>
              </Card>
            </section>
          )}
        </div>
      )}
    </AppShell>
  );
}
