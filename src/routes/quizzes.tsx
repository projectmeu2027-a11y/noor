import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CircleCheck } from "lucide-react";

import { AppShell } from "@/components/noor/AppShell";
import { buttonStyles } from "@/components/noor/button-styles";
import { Mascot } from "@/components/noor/Mascot";
import { Card, NoticeBanner, PageHeader, PlaceholderBadge } from "@/components/noor/ui-bits";
import { toArabicDigits } from "@/lib/arabic";
import { quizzes } from "@/lib/placeholder-data";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/quizzes")({
  head: () => ({ meta: pageMeta("الاختبارات", "اختبارات قصيرة تقيس تقدّم الطفل في القراءة في منصة نور.") }),
  component: QuizzesPage,
});

const sampleOptions = ["الخيار الأول", "الخيار الثاني", "الخيار الثالث", "الخيار الرابع"];

function QuizzesPage() {
  const [selected, setSelected] = useState<number | null>(null);

  return (
    <AppShell>
      <PageHeader
        title="الاختبارات"
        subtitle="اختبارات قصيرة تجمع بها النجوم."
        aside={<Mascot priority className="w-24 sm:w-32" />}
      />
      <NoticeBanner title="الأسئلة الرسمية لم تُضف بعد">
        الاختبارات والنتائج الظاهرة هنا تجريبية لعرض شكل الصفحة فقط.
      </NoticeBanner>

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
            نص السؤال التجريبي يظهر هنا
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2" role="group" aria-label="خيارات الإجابة">
            {sampleOptions.map((option, i) => (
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
    </AppShell>
  );
}
