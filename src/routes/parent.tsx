import { createFileRoute } from "@tanstack/react-router";
import { BookOpen, Lightbulb, ListChecks, Star } from "lucide-react";

import { AppShell } from "@/components/noor/AppShell";
import { Card, PageHeader, ProgressBar, StatCard } from "@/components/noor/ui-bits";
import { toArabicDigits } from "@/lib/arabic";
import { lessons, quizzes, recommendations, sampleChild } from "@/lib/placeholder-data";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/parent")({
  head: () => ({ meta: pageMeta("لوحة ولي الأمر", "لوحة ولي الأمر في منصة نور: تقدّم الطفل ونتائج الاختبارات والتوصيات.") }),
  component: ParentDashboard,
});

const statusLabel = { completed: "مكتمل", current: "قيد التعلّم", locked: "لم يبدأ" };

function ParentDashboard() {
  return (
    <AppShell>
      <PageHeader
        title="لوحة ولي الأمر"
        subtitle={`متابعة تقدّم ${sampleChild.name} في القراءة.`}
      />

      <section className="grid gap-5 sm:grid-cols-3" aria-label="ملخّص التقدّم">
        <StatCard
          icon={<BookOpen />}
          label="الدروس المكتملة"
          value={`${toArabicDigits(sampleChild.completedLessons)} من ${toArabicDigits(sampleChild.totalLessons)}`}
        />
        <StatCard icon={<Star />} label="النجوم" value={toArabicDigits(sampleChild.stars)} />
        <StatCard
          icon={<ListChecks />}
          label="اختبارات مُنجزة"
          value={toArabicDigits(quizzes.filter((q) => q.status === "completed").length)}
        />
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-2xl font-extrabold text-foreground">تقدّم الطفل</h2>
          <ProgressBar value={sampleChild.overallProgress} label="التقدّم العام" />
          <h3 className="mb-3 mt-6 text-xl font-bold text-foreground">إكمال الدروس</h3>
          <ul className="space-y-3">
            {lessons.map((lesson) => (
              <li key={lesson.id} className="rounded-2xl bg-muted p-4">
                <ProgressBar value={lesson.progress} label={`${lesson.title} · ${statusLabel[lesson.status]}`} />
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-6">
          <Card>
            <h2 className="mb-4 text-2xl font-extrabold text-foreground">نتائج الاختبارات</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-start">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th scope="col" className="py-2 text-start font-bold">الاختبار</th>
                    <th scope="col" className="py-2 text-start font-bold">النتيجة</th>
                  </tr>
                </thead>
                <tbody>
                  {quizzes.map((quiz) => (
                    <tr key={quiz.id} className="border-b border-border last:border-0">
                      <td className="py-3 font-bold text-foreground">{quiz.title}</td>
                      <td className="py-3 text-foreground">
                        {quiz.status === "completed" ? quiz.result : "لم يُحلّ بعد"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card>
            <h2 className="mb-4 text-2xl font-extrabold text-foreground">توصيات للتعلّم</h2>
            <ul className="space-y-3">
              {recommendations.map((text) => (
                <li key={text} className="flex items-start gap-3 rounded-2xl bg-accent p-4 text-accent-foreground">
                  <Lightbulb className="mt-1 size-6 shrink-0" aria-hidden="true" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
