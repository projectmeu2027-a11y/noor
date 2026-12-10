import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { gradeQuiz, publicQuizQuestions } from "./quiz-rules";

export const getQuizCatalog = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { childQuizContext } = await import("./quiz.server");
    const child = await childQuizContext(context.supabase, context.userId);
    const [quizzes, attempts] = await Promise.all([
      context.supabase.from("quizzes").select("id, title, description, lesson_id").eq("is_published", true).order("created_at").limit(100),
      context.supabase.from("quiz_attempts").select("id, quiz_id, score, max_score, completed_at").eq("child_id", child.childId).not("completed_at", "is", null).order("completed_at", { ascending: false }).limit(200),
    ]);
    if (quizzes.error || attempts.error) throw new Error("تعذّر تحميل الاختبارات.");
    return (quizzes.data ?? []).map((quiz) => ({ ...quiz, available: child.canOpen(quiz.lesson_id), lessonTitle: child.lessons.find((lesson) => lesson.id === quiz.lesson_id)?.title ?? "", result: (attempts.data ?? []).filter((attempt) => attempt.quiz_id === quiz.id).sort((a, b) => b.score / b.max_score - a.score / a.max_score)[0] ?? null }));
  });

export const beginQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ quizId: z.string().uuid() }))
  .handler(async ({ context, data }) => {
    const { allowedQuiz, quizQuestions } = await import("./quiz.server");
    const { childId, quiz } = await allowedQuiz(context.supabase, context.userId, data.quizId);
    const questions = await quizQuestions(quiz.id);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const attempt = await supabaseAdmin.from("quiz_attempts").insert({ child_id: childId, quiz_id: quiz.id, max_score: questions.length }).select("id").single();
    if (attempt.error || !attempt.data) throw new Error("تعذّر بدء الاختبار.");
    return { attemptId: attempt.data.id, quizId: quiz.id, title: quiz.title, questions: publicQuizQuestions(questions) };
  });

export const submitQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ attemptId: z.string().uuid(), answers: z.array(z.object({ questionId: z.string().uuid(), optionIndex: z.number().int().min(0) })).min(1).max(100) }))
  .handler(async ({ context, data }) => {
    const { childQuizContext, allowedQuiz, quizQuestions } = await import("./quiz.server");
    const child = await childQuizContext(context.supabase, context.userId);
    const attempt = await context.supabase.from("quiz_attempts").select("id, quiz_id, completed_at, score, max_score").eq("id", data.attemptId).eq("child_id", child.childId).single();
    if (attempt.error || !attempt.data) throw new Error("هذه المحاولة غير متاحة لحسابك.");
    if (attempt.data.completed_at) return { score: attempt.data.score, maxScore: attempt.data.max_score, review: [], repeated: true };
    await allowedQuiz(context.supabase, context.userId, attempt.data.quiz_id);
    const graded = gradeQuiz(await quizQuestions(attempt.data.quiz_id), data.answers);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const saved = await supabaseAdmin.rpc("finish_quiz_attempt_once", { _attempt_id: attempt.data.id, _child_id: child.childId, _score: graded.score, _max_score: graded.maxScore });
    if (saved.error) throw new Error("تعذّر حفظ النتيجة. حاول إرسالها مرة أخرى.");
    const result = z.object({ accepted: z.boolean(), score: z.number(), maxScore: z.number() }).parse(saved.data);
    return { score: result.score, maxScore: result.maxScore, review: result.accepted ? graded.review : [], repeated: !result.accepted };
  });