import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Lock } from "lucide-react";

import { AppShell } from "@/components/noor/AppShell";
import { buttonStyles } from "@/components/noor/button-styles";
import { Card, NoticeBanner, PageHeader, ProgressBar, Stars } from "@/components/noor/ui-bits";
import { isLessonLocked } from "@/lib/lesson-access";
import { lessons } from "@/lib/placeholder-data";
import { pageMeta } from "@/lib/seo";
import { useAuth } from "@/lib/auth-context";
import { LiveLearningCatalog } from "@/components/noor/LiveLearning";

export const Route = createFileRoute("/lessons/")({
  head: () => ({ meta: pageMeta("الدروس", "قائمة دروس القراءة العربية في منصة نور.") }),
  component: LessonsPage,
});

function LessonsPage() {
  const units = [...new Set(lessons.map((l) => l.unit))];
  const { user, isLoading } = useAuth();

  return (
    <AppShell>
      <PageHeader title="الدروس" subtitle="اختر درسًا لتبدأ القراءة مع نور." />
      <NoticeBanner title="الدروس الرسمية لم تُضف بعد">
        العناوين الظاهرة هنا تجريبية، وستُستبدل بدروس كتاب اللغة العربية للصف الأول.
      </NoticeBanner>

      {isLoading ? <p role="status">جارٍ التحقق من حسابك…</p> : user ? <LiveLearningCatalog key={user.id} userId={user.id} /> : units.map((unit) => (
        <section key={unit} className="mt-8" aria-label={unit}>
          <h2 className="mb-4 text-2xl font-extrabold text-foreground">{unit}</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {lessons
              .filter((l) => l.unit === unit)
              .map((lesson) => (
                <Card key={lesson.id} className="flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="min-w-0 truncate text-xl font-bold text-foreground">{lesson.title}</h3>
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
    </AppShell>
  );
}
