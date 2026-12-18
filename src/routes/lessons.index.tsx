import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, Lock, Sparkles } from "lucide-react";

import { AppShell } from "@/components/noor/AppShell";
import { buttonStyles } from "@/components/noor/button-styles";
import { LiveLearningCatalog } from "@/components/noor/LiveLearning";
import { Card, NoticeBanner, PageHeader, ProgressBar, Stars } from "@/components/noor/ui-bits";
import { toArabicDigits } from "@/lib/arabic";
import { findArabicLetter } from "@/lib/arabic-letters";
import { useAuth } from "@/lib/auth-context";
import { curriculumUnits } from "@/lib/curriculum";
import { isLessonLocked } from "@/lib/lesson-access";
import { lessons } from "@/lib/placeholder-data";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/lessons/")({
  head: () => ({
    meta: pageMeta("الدروس", "قائمة الدروس وفهرس وحدات كتاب «العربية لغتي» في منصة نور."),
  }),
  component: LessonsPage,
});

function LessonsPage() {
  const units = [...new Set(lessons.map((l) => l.unit))];
  const { user, isLoading } = useAuth();

  return (
    <AppShell>
      <PageHeader
        title="الدروس وفهرس الوحدات"
        subtitle="استعرض فهرس كتاب الصف الأول أو تدرّب عبر محرك الحروف التفاعلي."
      />
      <NoticeBanner title="الدروس الرسمية بانتظار ملف PDF الأصلي">
        عناوين الوحدات الخمس مأخوذة من فهرس كتاب «العربية لغتي – الصف الأول – الفصل الأول»، ويبقى
        المحتوى التفصيلي والنصوص الرسمية بانتظار إرفاق PDF الأصلي ومراجعته.
      </NoticeBanner>

      <Card className="mt-6 flex flex-wrap items-center justify-between gap-4 bg-gradient-hero">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-xl font-extrabold text-foreground">
            <Sparkles className="size-6 text-primary" aria-hidden="true" />
            تريد التدرّب الآن على الحروف والحركات؟
          </h2>
          <p className="mt-1 text-muted-foreground">
            استوديو الحروف التفاعلي يقدّم ٢٨ حرفًا بأمثلة تدريبية عامة (وليس نصًّا من الكتاب المدرسي).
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
          <section className="mt-10" aria-labelledby="toc-units-title">
            <h2 id="toc-units-title" className="text-2xl font-extrabold text-foreground">
              فهرس الوحدات الخمس في كتاب «العربية لغتي»
            </h2>
            <p className="mt-1 text-muted-foreground">
              كل العناصر التالية بانتظار رفع ملف PDF الأصلي والمراجعة قبل نشر النصوص والأنشطة
              الرسمية.
            </p>
            <div className="mt-5 grid gap-5 md:grid-cols-2">
              {curriculumUnits.map((unit) => (
                <Card key={unit.id} className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
                    <h3 className="flex items-center gap-2 text-xl font-extrabold text-foreground">
                      <BookOpen className="size-5 text-primary" aria-hidden="true" />
                      الوحدة {toArabicDigits(unit.order)}: {unit.title}
                    </h3>
                    <span className="text-xs font-bold text-muted-foreground">
                      ص {toArabicDigits(unit.firstPage)}
                    </span>
                  </div>
                  <ul className="space-y-2">
                    {unit.items.map((item) => {
                      const firstLetter = item.letters[0]
                        ? findArabicLetter(item.letters[0])
                        : undefined;
                      return (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-secondary/40 px-3 py-2 text-sm"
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
                          <div className="flex items-center gap-2">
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
              ))}
            </div>
          </section>

          {units.map((unit) => (
            <section key={unit} className="mt-10" aria-label={unit}>
              <h2 className="mb-4 text-2xl font-extrabold text-foreground">{unit}</h2>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {lessons
                  .filter((l) => l.unit === unit)
                  .map((lesson) => (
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
          ))}
        </>
      )}
    </AppShell>
  );
}
