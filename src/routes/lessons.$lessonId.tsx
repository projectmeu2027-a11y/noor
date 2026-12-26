import { useEffect } from "react";
import { createFileRoute, Link, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  Gamepad2,
  Headphones,
  ListChecks,
  Lock,
  PencilLine,
} from "lucide-react";

import { AppShell } from "@/components/noor/AppShell";
import { buttonStyles } from "@/components/noor/button-styles";
import { Mascot } from "@/components/noor/Mascot";
import { MissingVoiceNotice, NoorVoiceButton } from "@/components/noor/NoorVoiceButton";
import { Card, PageHeader, PlaceholderBadge, ProgressBar } from "@/components/noor/ui-bits";
import { stopAudio } from "@/lib/audio";
import { adjacentLessonIds, findLesson, isLessonLocked } from "@/lib/lesson-access";
import { lessonSections, sampleChild } from "@/lib/placeholder-data";
import { pageMeta } from "@/lib/seo";
import { useAuth } from "@/lib/auth-context";
import { LiveLearningLesson } from "@/components/noor/LiveLearning";

const sectionIcons = { listen: Headphones, read: BookOpenText, practice: PencilLine } as const;

export const Route = createFileRoute("/lessons/$lessonId")({
  loader: ({ params }) => {
    const lesson = findLesson(params.lessonId);
    return { lesson, ...adjacentLessonIds(params.lessonId) };
  },
  head: ({ loaderData }) => ({
    meta:
      loaderData && loaderData.lesson
        ? pageMeta(
            loaderData.lesson.title,
            `صفحة ${loaderData.lesson.title} في منصة نور (محتوى تجريبي).`,
          )
        : [...pageMeta("الدرس", "صفحة درس في منصة نور."), { name: "robots", content: "noindex" }],
  }),
  component: LessonDetails,
  notFoundComponent: LessonNotFound,
  errorComponent: LessonError,
});

function LessonNotFound() {
  return (
    <AppShell>
      <div className="mx-auto max-w-md text-center">
        <Mascot className="mx-auto w-40" />
        <h1 className="mt-4 text-3xl font-extrabold text-foreground">لم نجد هذا الدرس</h1>
        <Link to="/lessons" className={`${buttonStyles()} mt-6`}>
          العودة إلى الدروس
        </Link>
      </div>
    </AppShell>
  );
}

function LessonError({ error }: ErrorComponentProps) {
  console.error(error);
  return (
    <AppShell>
      <div className="mx-auto max-w-md text-center">
        <h1 className="text-3xl font-extrabold text-foreground">تعذّر فتح الدرس</h1>
        <Link to="/lessons" className={`${buttonStyles()} mt-6`}>
          العودة إلى الدروس
        </Link>
      </div>
    </AppShell>
  );
}

function LockedLesson({ lessonId }: { lessonId: string }) {
  return (
    <AppShell>
      <div className="mx-auto max-w-md text-center">
        <Mascot className="mx-auto w-40" />
        <h1 className="mt-4 text-3xl font-extrabold text-foreground">هذا الدرس مقفل</h1>
        <p className="mt-2 text-lg text-muted-foreground">
          أكمل الدرس السابق أولًا لتفتح نور هذا الدرس.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/lessons/$lessonId"
            params={{ lessonId: sampleChild.currentLessonId }}
            className={buttonStyles({ size: "lg" })}
          >
            أكمل درسك الحالي
            <ArrowLeft aria-hidden="true" />
          </Link>
          <Link to="/lessons" className={buttonStyles({ variant: "outline", size: "lg" })}>
            كل الدروس
          </Link>
        </div>
      </div>
    </AppShell>
  );
}

function LessonDetails() {
  const { lesson, previousId, nextId } = Route.useLoaderData();
  const { user } = useAuth();
  const { lessonId } = Route.useParams();

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, []);

  if (user)
    return (
      <AppShell>
        <LiveLearningLesson key={`${user.id}:${lessonId}`} userId={user.id} slug={lessonId} />
      </AppShell>
    );
  if (!lesson) return <LessonNotFound />;

  if (isLessonLocked(lesson)) return <LockedLesson lessonId={lesson.id} />;

  return (
    <AppShell>
      <Link
        to="/lessons"
        className="mb-4 inline-flex items-center gap-2 font-bold text-primary hover:underline"
      >
        <ArrowRight className="size-5" aria-hidden="true" />
        كل الدروس
      </Link>
      <PageHeader
        title={lesson.title}
        subtitle={lesson.unit}
        aside={<Mascot priority className="w-24 sm:w-32" />}
      />

      <Card className="mb-6 space-y-4">
        <ProgressBar value={lesson.progress} label="تقدّمي في هذا الدرس" />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <MissingVoiceNotice label="تسجيل نص الدرس بصوت نور الرسمي قيد الإضافة" />
          <NoorVoiceButton clipId="lets_go" label="هيا بنا!" variant="gold" />
        </div>
      </Card>

      <div className="grid gap-5 md:grid-cols-3">
        {lessonSections.map((section) => {
          const Icon = sectionIcons[section.key];
          return (
            <Card key={section.key}>
              <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-gradient-primary text-primary-foreground">
                <Icon className="size-7" aria-hidden="true" />
              </div>
              <h2 className="text-2xl font-bold text-foreground">{section.title}</h2>
              <div className="mt-3 rounded-2xl border-2 border-dashed border-border bg-muted p-5 text-center">
                <PlaceholderBadge>مكان مخصّص للمحتوى</PlaceholderBadge>
                <p className="mt-2 text-muted-foreground">{section.text}</p>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mt-8 flex flex-wrap gap-4">
        <Link to="/games" className={buttonStyles({ variant: "gold", size: "lg" })}>
          <Gamepad2 aria-hidden="true" />
          العب لعبة
        </Link>
        <Link to="/quizzes" className={buttonStyles({ size: "lg" })}>
          <ListChecks aria-hidden="true" />
          اختبر نفسك
        </Link>
      </div>

      <nav className="mt-8 flex flex-wrap justify-between gap-4" aria-label="التنقل بين الدروس">
        {previousId ? (
          <Link
            to="/lessons/$lessonId"
            params={{ lessonId: previousId }}
            className={buttonStyles({ variant: "outline" })}
          >
            <ArrowRight aria-hidden="true" />
            الدرس السابق
          </Link>
        ) : (
          <span />
        )}
        {nextId && (
          <Link
            to="/lessons/$lessonId"
            params={{ lessonId: nextId }}
            className={buttonStyles({ variant: "outline" })}
          >
            الدرس التالي
            <ArrowLeft aria-hidden="true" />
          </Link>
        )}
      </nav>
    </AppShell>
  );
}
