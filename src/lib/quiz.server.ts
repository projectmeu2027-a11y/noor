import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { canOpenPersistedLesson } from "./lesson-access";
import { parseQuizQuestions } from "./quiz-rules";

export async function childQuizContext(supabase: SupabaseClient<Database>, userId: string) {
  const role = await supabase.rpc("has_role", { _user_id: userId, _role: "child" });
  if (role.error || !role.data) throw new Error("الاختبارات متاحة لحساب الطفل فقط.");
  const child = await supabase.from("children").select("id").eq("profile_id", userId).single();
  if (child.error || !child.data) throw new Error("حساب الطفل غير مرتبط.");
  const [lessons, progress] = await Promise.all([
    supabase.from("lessons").select("id, title, sort_order").eq("is_published", true).order("sort_order").order("id").limit(100),
    supabase.from("user_progress").select("lesson_id, status").eq("child_id", child.data.id).limit(100),
  ]);
  if (lessons.error || progress.error) throw new Error("تعذّر تحميل تقدم الطفل.");
  const orderedIds = (lessons.data ?? []).map((lesson) => lesson.id);
  const completed = new Set((progress.data ?? []).filter((row) => row.status === "completed").map((row) => row.lesson_id));
  return { childId: child.data.id, lessons: lessons.data ?? [], canOpen: (id: string) => canOpenPersistedLesson(id, orderedIds, completed) };
}

export async function allowedQuiz(supabase: SupabaseClient<Database>, userId: string, quizId: string) {
  const child = await childQuizContext(supabase, userId);
  const quiz = await supabase.from("quizzes").select("id, title, lesson_id").eq("id", quizId).eq("is_published", true).single();
  if (quiz.error || !quiz.data || !child.canOpen(quiz.data.lesson_id)) throw new Error("هذا الاختبار غير متاح. أكمل الدروس السابقة أولًا.");
  return { ...child, quiz: quiz.data };
}

export async function quizQuestions(quizId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const questions = await supabaseAdmin.from("questions").select("id, prompt, options, correct_option_index").eq("quiz_id", quizId).order("sort_order").order("id").limit(100);
  if (questions.error) throw new Error("تعذّر تحميل الأسئلة.");
  const parsed = parseQuizQuestions(questions.data ?? []);
  if (!parsed.length) throw new Error("لم تُضف أسئلة لهذا الاختبار بعد.");
  return parsed;
}