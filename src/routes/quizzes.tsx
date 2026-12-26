import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CircleCheck, Volume2 } from "lucide-react";

import { AppShell } from "@/components/noor/AppShell";
import { AudioControlsBar } from "@/components/noor/AudioControlsBar";
import { buttonStyles } from "@/components/noor/button-styles";
import { Mascot } from "@/components/noor/Mascot";
import { MissingVoiceNotice } from "@/components/noor/NoorVoiceButton";
import { Card, NoticeBanner, PageHeader, PlaceholderBadge } from "@/components/noor/ui-bits";
import { toArabicDigits } from "@/lib/arabic";
import { stopAudio } from "@/lib/audio";
import { getNoorVoiceClip } from "@/lib/noor-voice-registry";
import { quizzes, sampleQuestion } from "@/lib/placeholder-data";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth-context";
import { LiveQuizzes } from "@/components/noor/LiveQuizzes";

export const Route = createFileRoute("/quizzes")({
  head: () => ({
    meta: pageMeta("الاختبارات", "اختبارات قصيرة تقيس تقدّم الطفل في القراءة في منصة نور."),
  }),
  component: QuizzesPage,
});

function QuizzesPage() {
  const [selected, setSelected] = useState<number | null>(null);
  const { user, isLoading } = useAuth();

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, []);

  return (
    <AppShell>
      <PageHeader
        title="الاختبارات"
        subtitle="اختبارات قصيرة تجمع بها النجوم."
        aside={<Mascot priority className="w-24 sm:w-32" />}
      />
      <NoticeBanner title="الأسئلة الرسمية لم تُضف بعد">
        الاختبارات التجريبية ليست من الكتاب الرسمي. المحتوى العام للحروف يُوسم بوضوح. عند دخول الطفل
        تُحفظ النتائج، وتُمنح نجوم أفضل نتيجة دون تكرار.
      </NoticeBanner>

      <Card className="mt-6 border-2 border-primary/20 bg-gradient-hero">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <p className="flex items-center gap-2 font-display text-sm font-bold text-primary">
              <Volume2 className="size-4" aria-hidden="true" />
              صوت نور الرسمي (MP3): «{getNoorVoiceClip("are_you_ready").text}»
            </p>
            <MissingVoiceNotice label="تسجيل أسئلة الاختبار وتغذيته الراجعة بصوت نور قيد الإضافة" />
          </div>
          <AudioControlsBar clipId="are_you_ready" playLabel="هل أنتم مستعدون؟" />
        </div>
      </Card>

      {isLoading ? (
        <p role="status">جارٍ التحقق من حسابك…</p>
      ) : user ? (
        <LiveQuizzes key={user.id} userId={user.id} />
      ) : (
        <>
          <p className="mt-6 font-bold text-muted-foreground">
            هذا عرض تجريبي فقط. سجّل الدخول بحساب الطفل لتبدأ اختبارًا وتحفظ نتيجته.
          </p>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {quizzes.map((quiz) => (
              <Card key={quiz.id} className="flex flex-col gap-3">
                <h2 className="text-xl font-bold text-foreground">{quiz.title}</h2>
                <p className="text-muted-foreground">{toArabicDigits(quiz.questions)} أسئلة</p>
                {quiz.status === "completed" ? (
                  <p className="inline-flex items-center gap-2 font-bold text-foreground">
                    <CircleCheck className="size-5 text-success" aria-hidden="true" />
                    النتيجة: {quiz.result}
                  </p>
                ) : (
                  <button type="button" disabled className={buttonStyles({ size: "sm" })}>
                    قريبًا
                  </button>
                )}
              </Card>
            ))}
          </div>

          <section className="mt-10" aria-labelledby="sample-question">
            <Card>
              <PlaceholderBadge className="mb-3">مثال على شكل السؤال</PlaceholderBadge>
              <h2 id="sample-question" className="text-2xl font-extrabold text-foreground">
                {sampleQuestion.prompt}
              </h2>
              <div
                className="mt-5 grid gap-4 sm:grid-cols-2"
                role="group"
                aria-label="خيارات الإجابة"
              >
                {sampleQuestion.options.map((option, i) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected === i}
                    onClick={() => setSelected(i)}
                    className={cn(
                      "min-h-16 rounded-2xl border-2 px-5 text-start font-display text-xl font-bold transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                      selected === i
                        ? "border-primary bg-secondary text-primary"
                        : "border-border bg-card text-foreground hover:bg-muted",
                    )}
                  >
                    {option}
                  </button>
                ))}
              </div>
              <p className="mt-4 text-muted-foreground" aria-live="polite">
                {selected === null
                  ? "اختر إجابة لتجرّب شكل الاختيار."
                  : "تم تحديد اختيارك. التصحيح يُضاف مع الأسئلة الرسمية."}
              </p>
            </Card>
          </section>
        </>
      )}
    </AppShell>
  );
}
