import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, Lock, Sparkles, Volume2 } from "lucide-react";

import { AppShell } from "@/components/noor/AppShell";
import { AudioControlsBar } from "@/components/noor/AudioControlsBar";
import { buttonStyles } from "@/components/noor/button-styles";
import { LiveLearningCatalog } from "@/components/noor/LiveLearning";
import { NoorVoiceButton } from "@/components/noor/NoorVoiceButton";
import { Card, NoticeBanner, PageHeader, ProgressBar, Stars } from "@/components/noor/ui-bits";
import { toArabicDigits } from "@/lib/arabic";
import { findArabicLetter } from "@/lib/arabic-letters";
import { stopAudio } from "@/lib/audio";
import { getNoorVoiceClip } from "@/lib/noor-voice-registry";
import { useAuth } from "@/lib/auth-context";
import { curriculumUnits } from "@/lib/curriculum";
import { isLessonLocked } from "@/lib/lesson-access";
import { lessons } from "@/lib/placeholder-data";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/lessons/")({
  head: () => ({
    meta: pageMeta(
      "دروس الوحدة الأولى: أسرتي",
      "دروس الوحدة الأولى «أسرتي» من كتاب «العربية لغتي – الصف الأول – الفصل الأول» في منصة نور.",
    ),
  }),
  component: LessonsPage,
});

function LessonsPage() {
  const unit1 = curriculumUnits[0];
  const { user, isLoading } = useAuth();

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, []);

  return (
    <AppShell>
      <PageHeader
        title="دروس الوحدة الأولى: أسرتي"
        subtitle="محتوى هذه النسخة النهائية مخصّص للوحدة الأولى «أسرتي» فقط من الصف الأول الأساسي."
      />

      <NoticeBanner title="الدروس الرسمية بانتظار صفحات PDF الأصلية">
        عناصر الوحدة الأولى «أسرتي» مأخوذة من فهرس كتاب «العربية لغتي – الصف الأول – الفصل الأول»،
        وتبقى النصوص والتدريبات الرسمية للكتاب بانتظار إرفاق صفحات PDF الأصلية ومراجعتها.
      </NoticeBanner>

      <Card className="mt-6 border-2 border-primary/20 bg-gradient-hero">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 font-display text-sm font-bold text-primary">
              <Volume2 className="size-4" aria-hidden="true" />
              الترحيب الصوتي للوحدة الأولى (MP3)
            </p>
            <p className="mt-2 text-lg font-medium text-foreground">
              «{getNoorVoiceClip("unit1_topic").text}»
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <AudioControlsBar clipId="unit1_topic" playLabel="استمع لمقدمة الوحدة" />
            <NoorVoiceButton clipId="welcome_full" label="الترحيب الكامل" />
          </div>
        </div>
      </Card>

      <Card className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-xl font-extrabold text-foreground">
            <Sparkles className="size-6 text-primary" aria-hidden="true" />
            تريد التدرّب الآن على حروف الوحدة الأولى؟
          </h2>
          <p className="mt-1 text-muted-foreground">
            استوديو الحروف يركّز على الحروف الخمسة للوحدة الأولى: الألف (ا/ى)، الواو (و)، الياء (ي)،
            الباء (ب)، والميم (م).
          </p>
        </div>
        <Link to="/letters" className={buttonStyles({ size: "md" })}>
          افتح استوديو الحروف
          <ArrowLeft aria-hidden="true" />
        </Link>
      </Card>

      {isLoading ? (
        <p role="status" className="mt-6">
          جارٍ التحقق من حسابك…
        </p>
      ) : user ? (
        <LiveLearningCatalog key={user.id} userId={user.id} />
      ) : (
        <>
          {unit1 && (
            <section className="mt-10" aria-labelledby="toc-unit1-title">
              <h2 id="toc-unit1-title" className="text-2xl font-extrabold text-foreground">
                فهرس الوحدة الأولى: {unit1.title} ({toArabicDigits(unit1.items.length)} عناصر)
              </h2>
              <p className="mt-1 text-muted-foreground">
                كل عنصر أدناه موثّق برقم صفحته المطبوع في فهرس الكتاب، وبانتظار إدخال نصه الرسمي.
              </p>
              <Card className="mt-5">
                <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
                  <h3 className="flex items-center gap-2 text-xl font-extrabold text-foreground">
                    <BookOpen className="size-5 text-primary" aria-hidden="true" />
                    الوحدة {toArabicDigits(unit1.order)}: {unit1.title}
                  </h3>
                  <span className="text-xs font-bold text-muted-foreground">
                    تبدأ ص {toArabicDigits(unit1.firstPage)}
                  </span>
                </div>
                <ul className="mt-3 space-y-2">
                  {unit1.items.map((item) => {
                    const firstLetter = item.letters[0]
                      ? findArabicLetter(item.letters[0])
                      : undefined;
                    return (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-secondary/40 px-4 py-3 text-sm"
                      >
                        <div className="min-w-0">
                          <span className="font-display font-bold text-foreground">
                            {item.label ? `${item.label}: ` : ""}
                            {item.title}
                          </span>
                          <span className="ms-2 text-xs text-muted-foreground">
                            (ص {toArabicDigits(item.page)})
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-foreground">
                            بانتظار PDF الأصلي
                          </span>
                          {firstLetter && (
                            <Link
                              to="/letters"
                              search={{ letter: firstLetter.id }}
                              className="font-display text-xs font-bold text-primary hover:underline"
                            >
                              تدرّب على الحرف
                            </Link>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </section>
          )}

          <section className="mt-10" aria-label="معاينة الدروس التجريبية للوحدة الأولى">
            <h2 className="mb-4 text-2xl font-extrabold text-foreground">
              معاينة تدفق الدروس (لغير المسجّلين)
            </h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {lessons.map((lesson) => (
                <Card key={lesson.id} className="flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="min-w-0 truncate text-xl font-bold text-foreground">
                      {lesson.title}
                    </h3>
                    <Stars count={lesson.stars} />
                  </div>
                  <ProgressBar value={lesson.progress} label="التقدّم" />
                  {isLessonLocked(lesson) ? (
                    <span className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-muted font-display font-bold text-muted-foreground">
                      <Lock className="size-5" aria-hidden="true" />
                      مقفل
                    </span>
                  ) : (
                    <Link
                      to="/lessons/$lessonId"
                      params={{ lessonId: lesson.id }}
                      className={buttonStyles({
                        variant: lesson.status === "current" ? "primary" : "soft",
                      })}
                    >
                      {lesson.status === "current" ? "أكمل الدرس" : "راجع الدرس"}
                      <ArrowLeft aria-hidden="true" />
                    </Link>
                  )}
                </Card>
              ))}
            </div>
          </section>
        </>
      )}
    </AppShell>
  );
}
