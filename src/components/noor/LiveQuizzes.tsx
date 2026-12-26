import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { beginQuiz, getQuizCatalog, submitQuiz } from "@/lib/quiz.functions";
import { toArabicDigits } from "@/lib/arabic";
import { buttonStyles } from "./button-styles";
import { MissingVoiceNotice, NoorVoiceButton } from "./NoorVoiceButton";
import { Card } from "./ui-bits";
import { cn } from "@/lib/utils";

export function LiveQuizzes({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const catalogFn = useServerFn(getQuizCatalog);
  const startFn = useServerFn(beginQuiz);
  const submitFn = useServerFn(submitQuiz);
  const catalog = useQuery({
    queryKey: ["quiz-catalog", userId],
    queryFn: () => catalogFn(),
    retry: false,
  });
  const [active, setActive] = useState<Awaited<ReturnType<typeof beginQuiz>> | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<Awaited<ReturnType<typeof submitQuiz>> | null>(null);
  const start = useMutation({
    mutationFn: startFn,
    onSuccess: (attempt) => {
      setActive(attempt);
      setAnswers({});
      setResult(null);
      submit.reset();
    },
  });
  const submit = useMutation({
    mutationFn: submitFn,
    onSuccess: async (saved) => {
      setResult(saved);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["quiz-catalog"] }),
        queryClient.invalidateQueries({ queryKey: ["parent-dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["child-dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["learning-catalog"] }),
        queryClient.invalidateQueries({ queryKey: ["learning-lesson"] }),
      ]);
    },
  });
  if (catalog.isPending)
    return (
      <p role="status" className="mt-6 text-muted-foreground">
        جارٍ تحميل اختبارات حسابك…
      </p>
    );
  if (catalog.isError)
    return (
      <Card>
        <p role="alert" className="text-destructive">
          تعذّر عرض الاختبارات. هذه الصفحة متاحة لحساب الطفل المرتبط فقط.
        </p>
        <button
          type="button"
          className={`${buttonStyles({ variant: "outline" })} mt-4`}
          onClick={() => void catalog.refetch()}
        >
          حاول مرة أخرى
        </button>
      </Card>
    );

  return (
    <>
      <div className="mt-8 grid gap-5 md:grid-cols-3">
        {catalog.data.map((quiz) => (
          <Card key={quiz.id} className="flex flex-col gap-3">
            <h2 className="text-xl font-bold text-foreground">{quiz.title}</h2>
            <p className="text-muted-foreground">{quiz.lessonTitle}</p>
            {quiz.result && (
              <p className="font-bold text-foreground">
                أفضل نتيجة: {toArabicDigits(quiz.result.score)} من{" "}
                {toArabicDigits(quiz.result.max_score)}
              </p>
            )}
            {quiz.available ? (
              <button
                type="button"
                disabled={start.isPending || !!active}
                className={buttonStyles()}
                onClick={() => start.mutate({ data: { quizId: quiz.id } })}
              >
                {start.isPending ? "جارٍ البدء…" : "ابدأ الاختبار"}
              </button>
            ) : (
              <p className="font-bold text-muted-foreground">مقفل — أكمل الدروس السابقة</p>
            )}
          </Card>
        ))}
      </div>
      {!catalog.data.length && (
        <p className="mt-6 text-muted-foreground">لا توجد اختبارات منشورة بعد.</p>
      )}
      {start.isError && (
        <p role="alert" className="mt-4 text-destructive">
          تعذّر بدء الاختبار. تحقق من إكمال الدروس السابقة أو حاول مرة أخرى.
        </p>
      )}
      {active && (
        <section className="mt-8 space-y-5" aria-label="المحاولة الحالية">
          <h2 className="text-2xl font-extrabold text-foreground">{active.title} — محاولتي</h2>
          {!result && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-muted-foreground">
                  اختر إجابة لكل سؤال. يظهر التصحيح بعد إرسال جميع الإجابات.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <MissingVoiceNotice label="تسجيل أسئلة الاختبار بصوت نور قيد الإضافة" />
                  <NoorVoiceButton clipId="lets_go" label="هيا بنا!" variant="gold" />
                </div>
              </div>
              {active.questions.map((question, index) => (
                <Card key={question.id}>
                  <fieldset>
                    <legend className="text-xl font-bold text-foreground">
                      {toArabicDigits(index + 1)}. {question.prompt}
                    </legend>
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      {question.options.map((option, optionIndex) => (
                        <label
                          key={optionIndex}
                          className={cn(
                            "flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border-2 p-4 text-lg font-bold",
                            answers[question.id] === optionIndex
                              ? "border-primary bg-secondary text-primary"
                              : "border-border text-foreground",
                          )}
                        >
                          <input
                            type="radio"
                            name={question.id}
                            value={optionIndex}
                            checked={answers[question.id] === optionIndex}
                            disabled={submit.isPending}
                            onChange={() =>
                              setAnswers((previous) => ({
                                ...previous,
                                [question.id]: optionIndex,
                              }))
                            }
                          />
                          {option}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </Card>
              ))}
              {submit.isError && (
                <p role="alert" className="text-destructive">
                  تعذّر حفظ الإجابات. لم تُفقد اختياراتك؛ حاول الإرسال مرة أخرى.
                </p>
              )}
              <button
                type="button"
                disabled={
                  submit.isPending ||
                  active.questions.some((question) => answers[question.id] === undefined)
                }
                className={buttonStyles({ size: "lg" })}
                onClick={() =>
                  submit.mutate({
                    data: {
                      attemptId: active.attemptId,
                      answers: active.questions.map((question) => ({
                        questionId: question.id,
                        optionIndex: answers[question.id]!,
                      })),
                    },
                  })
                }
              >
                {submit.isPending ? "جارٍ حفظ النتيجة…" : "أنهي الاختبار"}
              </button>
              <button
                type="button"
                disabled={submit.isPending}
                className={`${buttonStyles({ variant: "outline" })} ms-3`}
                onClick={() => setActive(null)}
              >
                العودة إلى قائمة الاختبارات
              </button>
            </>
          )}
          {result && (
            <Card>
              <h3 className="text-2xl font-bold text-primary" role="status">
                تم حفظ نتيجتك: {toArabicDigits(result.score)} من {toArabicDigits(result.maxScore)}
              </h3>
              <div className="mt-2">
                <MissingVoiceNotice label="تسجيل التغذية الراجعة والتهنئة بصوت نور قيد الإضافة" />
              </div>
              <p className="mt-2 text-muted-foreground">
                أحسنت المحاولة! اجتياز ٨٠٪ يكمل الدرس؛ نجمة عند ٨٠٪، نجمتان عند ٩٠٪ وثلاث عند ١٠٠٪.
                تُحفظ أفضل نتيجة دون مضاعفة النجوم.
              </p>
              <ul className="mt-5 space-y-3">
                {result.review.map((answer) => (
                  <li key={answer.id} className="rounded-2xl bg-muted p-4 text-foreground">
                    <p className="font-bold">{answer.prompt}</p>
                    <p>{answer.isCorrect ? "إجابة صحيحة — أحسنت!" : "حاول مرة أخرى، أنت تتعلّم!"}</p>
                    <p>إجابتك: {answer.selected}</p>
                    {!answer.isCorrect && <p>الإجابة الصحيحة: {answer.correct}</p>}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className={`${buttonStyles()} mt-5`}
                onClick={() => setActive(null)}
              >
                العودة إلى الاختبارات
              </button>
            </Card>
          )}
        </section>
      )}
    </>
  );
}
