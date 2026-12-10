import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getLearningCatalog = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { childQuizContext } = await import("./quiz.server");
    const child = await childQuizContext(context.supabase, context.userId);
    const [units, lessons, progress] = await Promise.all([
      context.supabase.from("units").select("id, title").order("sort_order").limit(100),
      context.supabase.from("lessons").select("id, slug, title, unit_id").eq("is_published", true).order("sort_order").order("id").limit(100),
      context.supabase.from("user_progress").select("lesson_id, status, stars, progress").eq("child_id", child.childId).limit(100),
    ]);
    if (units.error || lessons.error || progress.error) throw new Error("تعذّر تحميل الدروس.");
    return (units.data ?? []).map((unit) => ({ ...unit, lessons: (lessons.data ?? []).filter((lesson) => lesson.unit_id === unit.id).map((lesson) => {
      const saved = (progress.data ?? []).find((row) => row.lesson_id === lesson.id);
      return { ...lesson, available: child.canOpen(lesson.id), progress: saved?.progress ?? 0, stars: saved?.stars ?? 0, completed: saved?.status === "completed" };
    }) }));
  });

export const getLearningLesson = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ slug: z.string().min(1).max(100) }))
  .handler(async ({ context, data }) => {
    const { childQuizContext } = await import("./quiz.server");
    const child = await childQuizContext(context.supabase, context.userId);
    const lesson = await context.supabase.from("lessons").select("id, slug, title, unit_id").eq("slug", data.slug).eq("is_published", true).maybeSingle();
    if (lesson.error) throw new Error("تعذّر تحميل الدرس.");
    if (!lesson.data) return { status: "missing" as const };
    if (!child.canOpen(lesson.data.id)) return { status: "locked" as const };
    // Fetch content only after checking persisted prerequisites.
    const [content, progress] = await Promise.all([
      context.supabase.from("lessons").select("content, summary").eq("id", lesson.data.id).single(),
      context.supabase.from("user_progress").select("progress, stars, status").eq("child_id", child.childId).eq("lesson_id", lesson.data.id).maybeSingle(),
    ]);
    if (content.error || progress.error) throw new Error("تعذّر تحميل محتوى الدرس.");
    return { status: "ready" as const, lesson: { ...lesson.data, ...content.data }, progress: progress.data?.progress ?? 0, stars: progress.data?.stars ?? 0 };
  });