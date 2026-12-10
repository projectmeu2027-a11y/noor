import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Lock, Play } from "lucide-react";

import { AppShell } from "@/components/noor/AppShell";
import { Mascot } from "@/components/noor/Mascot";
import { PageHeader, Stars } from "@/components/noor/ui-bits";
import { isLessonLocked } from "@/lib/lesson-access";
import { lessons } from "@/lib/placeholder-data";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth-context";
import { LiveLearningCatalog } from "@/components/noor/LiveLearning";

export const Route = createFileRoute("/journey")({
  head: () => ({ meta: pageMeta("رحلة التعلّم", "مسار التعلّم في منصة نور: الدروس المنجزة والدرس الحالي والدروس القادمة.") }),
  component: JourneyPage,
});

function JourneyPage() {
  const { user, isLoading } = useAuth();
  return (
    <AppShell>
      <PageHeader
        title="رحلة التعلّم"
        subtitle="اتبع الطريق مع نور، وافتح درسًا جديدًا كلما أنهيت درسًا."
        aside={<Mascot priority className="w-24 sm:w-32" />}
      />

      {isLoading ? <p role="status">جارٍ التحقق من حسابك…</p> : user ? <LiveLearningCatalog key={user.id} userId={user.id} /> : <ol className="relative mx-auto max-w-md">
        {lessons.map((lesson, i) => {
          const locked = isLessonLocked(lesson);
          const node = (
            <span
              className={cn(
                "flex size-20 items-center justify-center rounded-full border-4 border-card",
                lesson.status === "completed" && "bg-success text-success-foreground shadow-soft",
                lesson.status === "current" && "bg-gradient-gold text-gold-foreground shadow-pop-gold",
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
              <span className="block font-display font-bold text-foreground">{lesson.title}</span>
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
      }
    </AppShell>
  );
}
