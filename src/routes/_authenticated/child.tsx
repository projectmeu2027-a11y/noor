import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, BookOpen, Gamepad2, ListChecks, Map, Star, Trophy } from "lucide-react";

import { AppShell } from "@/components/noor/AppShell";
import { AccessDenied } from "@/components/noor/AccessDenied";
import { AudioControlsBar } from "@/components/noor/AudioControlsBar";
import { buttonStyles } from "@/components/noor/button-styles";
import { Mascot } from "@/components/noor/Mascot";
import { NoorVoiceButton } from "@/components/noor/NoorVoiceButton";
import {
  Card,
  NoticeBanner,
  PlaceholderBadge,
  ProgressBar,
  StatCard,
} from "@/components/noor/ui-bits";
import { toArabicDigits } from "@/lib/arabic";
import { stopAudio } from "@/lib/audio";
import { childDashboardQueryOptions } from "@/lib/dashboard-queries";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/child")({
  loader: ({ context }) => context.queryClient.ensureQueryData(childDashboardQueryOptions),
  head: () => ({
    meta: pageMeta("لوحة الطفل", "لوحة الطفل في منصة نور: التقدّم والدروس والألعاب والنجوم."),
  }),
  component: ChildDashboard,
});

const shortcuts = [
  { to: "/lessons", label: "الدروس", icon: BookOpen },
  { to: "/games", label: "الألعاب", icon: Gamepad2 },
  { to: "/quizzes", label: "الاختبارات", icon: ListChecks },
  { to: "/journey", label: "رحلتي", icon: Map },
] as const;

function ChildDashboard() {
  const { data } = useSuspenseQuery(childDashboardQueryOptions);
  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, []);
  if (data.status === "forbidden")
    return (
      <AppShell>
        <AccessDenied />
      </AppShell>
    );
  if (data.status === "unlinked") {
    return (
      <AppShell>
        <NoticeBanner title="حساب الطفل غير مرتبط">
          اطلب من ولي الأمر إنشاء حساب الطفل من لوحته.
        </NoticeBanner>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <section className="grid items-center gap-6 rounded-[2rem] bg-gradient-hero p-6 shadow-soft sm:p-8 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <PlaceholderBadge className="mb-3">الوحدة الأولى: أسرتي</PlaceholderBadge>
          <h1 className="text-3xl font-black text-foreground sm:text-4xl">
            مرحبًا يا <span className="text-primary">{data.child.name}</span>!
          </h1>
          <p className="mt-2 text-xl text-muted-foreground">
            نور سعيدة برؤيتك. هل نكمل تعلّم «أسرتي»؟
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <AudioControlsBar clipId="welcome_full" playLabel="استمع لرسالة نور" />
            <NoorVoiceButton clipId="lets_go" label="هيا بنا!" variant="gold" />
          </div>
          <div className="mt-6 max-w-md">
            <ProgressBar value={data.overallProgress} label="تقدّمي في التعلّم" />
          </div>
          {data.currentLessonSlug ? (
            <Link
              to="/lessons/$lessonId"
              params={{ lessonId: data.currentLessonSlug }}
              className={cn(buttonStyles({ size: "lg" }), "mt-6")}
            >
              أكمل التعلّم <ArrowLeft aria-hidden="true" />
            </Link>
          ) : (
            <Link to="/lessons" className={cn(buttonStyles({ size: "lg" }), "mt-6")}>
              استعرض الدروس
            </Link>
          )}
        </div>
        <Mascot priority float className="mx-auto w-44 sm:w-56" />
      </section>

      <section className="mt-8 grid gap-5 sm:grid-cols-3" aria-label="ملخّص">
        <StatCard icon={<Star />} label="نجومي" value={toArabicDigits(data.stars)} />
        <StatCard
          icon={<BookOpen />}
          label="دروس أنهيتها"
          value={`${toArabicDigits(data.completedLessons)} من ${toArabicDigits(data.totalLessons)}`}
        />
        <StatCard
          icon={<Trophy />}
          label="إنجازاتي"
          value={toArabicDigits(data.achievements.filter((a) => a.earned).length)}
        />
      </section>

      <section className="mt-10" aria-labelledby="shortcuts-title">
        <h2 id="shortcuts-title" className="mb-4 text-2xl font-extrabold text-foreground">
          ماذا تريد أن تفعل؟
        </h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {shortcuts.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="flex flex-col items-center gap-3 rounded-3xl border border-border bg-card p-6 text-center shadow-soft transition-transform duration-200 hover:-translate-y-1 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              <span className="flex size-16 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground">
                <Icon className="size-8" aria-hidden="true" />
              </span>
              <span className="font-display text-xl font-bold text-foreground">{label}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-10" aria-labelledby="achievements-title">
        <h2 id="achievements-title" className="mb-4 text-2xl font-extrabold text-foreground">
          إنجازاتي
        </h2>
        <Card>
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {data.achievements.map((achievement) => (
              <li key={achievement.id} className="flex flex-col items-center gap-2 text-center">
                <span
                  className={cn(
                    "flex size-16 items-center justify-center rounded-full",
                    achievement.earned
                      ? "bg-gradient-gold text-gold-foreground"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  <Trophy className="size-8" aria-hidden="true" />
                </span>
                <span className="font-bold text-foreground">{achievement.title}</span>
                <span className="text-sm text-muted-foreground">
                  {achievement.earned ? "حصلت عليه" : "لم يُفتح بعد"}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </section>
    </AppShell>
  );
}
