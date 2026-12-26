import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BookOpen, Gamepad2, ListChecks } from "lucide-react";

import { getLearningCatalog, getLearningLesson } from "@/lib/learning.functions";
import { MissingVoiceNotice, NoorVoiceButton } from "./NoorVoiceButton";
import { Card, ProgressBar, Stars } from "./ui-bits";
import { VoiceRecorderPanel } from "./VoiceRecorderPanel";
import { buttonStyles } from "./button-styles";

export function LiveLearningCatalog({ userId }: { userId: string }) {
  const fetchCatalog = useServerFn(getLearningCatalog);
  const query = useQuery({
    queryKey: ["learning-catalog", userId],
    queryFn: () => fetchCatalog(),
    retry: false,
  });
  if (query.isPending) return <p role="status">جارٍ تحميل رحلة حسابك…</p>;
  if (query.isError)
    return (
      <Card>
        <p role="alert">تعذّر تحميل الدروس. ادخل بحساب الطفل المرتبط.</p>
        <button
          type="button"
          className={`${buttonStyles()} mt-4`}
          onClick={() => void query.refetch()}
        >
          حاول مرة أخرى
        </button>
      </Card>
    );
  const nonEmptyUnits = query.data.filter((unit) => unit.lessons.length);
  const unit1Matches = nonEmptyUnits.filter((unit) => unit.title.includes("أسرتي"));
  const visibleUnits = unit1Matches.length > 0 ? unit1Matches : nonEmptyUnits.slice(0, 1);

  return (
    <>
      {visibleUnits.map((unit) => (
        <section key={unit.id} className="mt-8" aria-label={unit.title}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold text-foreground">{unit.title}</h2>
            <NoorVoiceButton clipId="unit1_topic" label="مقدمة أسرتي" />
          </div>
          <ProgressBar
            label="تقدم الوحدة"
            value={Math.round(
              unit.lessons.reduce((sum, lesson) => sum + lesson.progress, 0) / unit.lessons.length,
            )}
          />
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {unit.lessons.map((lesson) => (
              <Card key={lesson.id} className="flex flex-col gap-4">
                <h3 className="text-xl font-bold text-foreground">{lesson.title}</h3>
                <Stars count={lesson.stars} />
                <ProgressBar label="التقدّم" value={lesson.progress} />
                {lesson.available ? (
                  <Link
                    to="/lessons/$lessonId"
                    params={{ lessonId: lesson.slug }}
                    className={buttonStyles()}
                  >
                    {lesson.completed ? "راجع الدرس" : "أكمل الدرس"}
                  </Link>
                ) : (
                  <p className="text-muted-foreground">مقفل — أكمل الدرس السابق</p>
                )}
              </Card>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

export function LiveLearningLesson({ userId, slug }: { userId: string; slug: string }) {
  const fetchLesson = useServerFn(getLearningLesson);
  const query = useQuery({
    queryKey: ["learning-lesson", userId, slug],
    queryFn: () => fetchLesson({ data: { slug } }),
    retry: false,
  });
  if (query.isPending) return <p role="status">جارٍ تحميل درسك…</p>;
  if (query.isError)
    return (
      <Card>
        <p role="alert">تعذّر تحميل الدرس. ادخل بحساب الطفل أو حاول مرة أخرى.</p>
        <button
          type="button"
          className={`${buttonStyles()} mt-4`}
          onClick={() => void query.refetch()}
        >
          حاول مرة أخرى
        </button>
      </Card>
    );
  if (query.data.status !== "ready")
    return (
      <Card>
        <h1 className="text-3xl font-bold text-foreground">
          {query.data.status === "locked" ? "هذا الدرس مقفل" : "لم نجد هذا الدرس"}
        </h1>
        <p className="mt-3 text-muted-foreground">أكمل الدروس السابقة لتتابع التعلّم.</p>
        <Link to="/lessons" className={`${buttonStyles()} mt-5`}>
          كل الدروس
        </Link>
      </Card>
    );

  const spokenText =
    query.data.lesson.content || query.data.lesson.summary || query.data.lesson.title;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold text-foreground">{query.data.lesson.title}</h1>
      <ProgressBar label="تقدّمي في هذا الدرس" value={query.data.progress} />

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-bold text-primary">{query.data.lesson.summary}</p>
          <div className="flex flex-wrap items-center gap-2">
            <MissingVoiceNotice label="تسجيل نص الدرس بصوت نور الرسمي قيد الإضافة" />
            <NoorVoiceButton clipId="lets_go" label="هيا بنا!" variant="gold" />
          </div>
        </div>
        <p className="mt-4 whitespace-pre-wrap text-xl leading-loose text-foreground">
          {query.data.lesson.content || "المحتوى التعليمي لهذا الدرس لم يُضف بعد."}
        </p>
      </Card>

      <VoiceRecorderPanel modelText={spokenText.slice(0, 80)} modelLabel="النص" />

      <p className="text-muted-foreground">
        اجتز الاختبار بنسبة ٨٠٪ لفتح الدرس التالي. يُحتفظ بأفضل تقدم ونجوم دون تكرار المكافأة.
      </p>

      <div className="flex flex-wrap gap-3">
        <Link to="/quizzes" className={buttonStyles({ size: "lg" })}>
          <ListChecks aria-hidden="true" />
          اختبر نفسك
        </Link>
        <Link to="/letters" className={buttonStyles({ variant: "outline", size: "lg" })}>
          <BookOpen aria-hidden="true" />
          تدرّب على الحروف والكتابة
        </Link>
        <Link to="/games" className={buttonStyles({ variant: "soft", size: "lg" })}>
          <Gamepad2 aria-hidden="true" />
          العب الألعاب التفاعلية
        </Link>
      </div>
    </div>
  );
}
