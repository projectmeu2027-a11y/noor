import { createFileRoute, Link, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, BookOpenText, Gamepad2, Headphones, ListChecks, PencilLine } from "lucide-react";

import { AppShell } from "@/components/noor/AppShell";
import { buttonStyles } from "@/components/noor/button-styles";
import { Mascot } from "@/components/noor/Mascot";
import { Card, PageHeader, PlaceholderBadge, ProgressBar } from "@/components/noor/ui-bits";
import { lessons } from "@/lib/placeholder-data";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/lessons/$lessonId")({
  loader: ({ params }) => {
    const index = lessons.findIndex((l) => l.id === params.lessonId);
    const lesson = lessons[index];
    if (!lesson) throw notFound();
    return {
      lesson,
      previousId: lessons[index - 1]?.id ?? null,
      nextId: lessons[index + 1]?.id ?? null,
    };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? pageMeta(loaderData.lesson.title, `صفحة ${loaderData.lesson.title} في منصة نور (محتوى تجريبي).`)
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

const parts = [
  { icon: Headphones, title: "أستمع", text: "هنا يُضاف تسجيل صوتي لنص الدرس." },
  { icon: BookOpenText, title: "أقرأ", text: "هنا يُضاف نص الدرس من الكتاب الرسمي." },
  { icon: PencilLine, title: "أتدرّب", text: "هنا تُضاف تدريبات الدرس وأنشطته." },
];

function LessonDetails() {
  const { lesson, previousId, nextId } = Route.useLoaderData();

  return (
    <AppShell>
      <Link to="/lessons" className="mb-4 inline-flex items-center gap-2 font-bold text-primary hover:underline">
        <ArrowRight className="size-5" aria-hidden="true" />
        كل الدروس
      </Link>
      <PageHeader
        title={lesson.title}
        subtitle={lesson.unit}
        aside={<Mascot priority className="w-24 sm:w-32" />}
      />

      <Card className="mb-6">
        <ProgressBar value={lesson.progress} label="تقدّمي في هذا الدرس" />
      </Card>

      <div className="grid gap-5 md:grid-cols-3">
        {parts.map(({ icon: Icon, title, text }) => (
          <Card key={title}>
            <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-gradient-primary text-primary-foreground">
              <Icon className="size-7" aria-hidden="true" />
            </div>
            <h2 className="text-2xl font-bold text-foreground">{title}</h2>
            <div className="mt-3 rounded-2xl border-2 border-dashed border-border bg-muted p-5 text-center">
              <PlaceholderBadge>مكان مخصّص للمحتوى</PlaceholderBadge>
              <p className="mt-2 text-muted-foreground">{text}</p>
            </div>
          </Card>
        ))}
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
          <Link to="/lessons/$lessonId" params={{ lessonId: previousId }} className={buttonStyles({ variant: "outline" })}>
            <ArrowRight aria-hidden="true" />
            الدرس السابق
          </Link>
        ) : (
          <span />
        )}
        {nextId && (
          <Link to="/lessons/$lessonId" params={{ lessonId: nextId }} className={buttonStyles({ variant: "outline" })}>
            الدرس التالي
            <ArrowLeft aria-hidden="true" />
          </Link>
        )}
      </nav>
    </AppShell>
  );
}
