import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { childEmailForUsername, normalizeChildUsername } from "@/lib/child-auth";

type ProgressStatus = "not_started" | "in_progress" | "completed";

export interface LessonProgressView {
  id: string;
  slug: string;
  title: string;
  status: ProgressStatus;
  progress: number;
  stars: number;
}

export interface ChildDashboardView {
  status: "ready";
  child: { id: string; name: string };
  stars: number;
  completedLessons: number;
  totalLessons: number;
  overallProgress: number;
  currentLessonSlug: string | null;
  achievements: Array<{ id: string; title: string; earned: boolean }>;
}

export interface UnitProgressView {
  id: string;
  title: string;
  completedLessons: number;
  totalLessons: number;
  progress: number;
}

export interface ParentChildView {
  id: string;
  name: string;
  stars: number;
  completedLessons: number;
  totalLessons: number;
  overallProgress: number;
  lastActivityAt: string | null;
  units: UnitProgressView[];
  lessons: LessonProgressView[];
  quizResults: Array<{
    id: string;
    title: string;
    lessonTitle: string | null;
    score: number | null;
    maxScore: number | null;
    attemptsCount: number;
    passed: boolean;
  }>;
  lessonsNeedingReview: string[];
}

async function hasRole(
  supabase: SupabaseClient<Database>,
  userId: string,
  role: "parent" | "child" | "admin",
): Promise<boolean> {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: role });
  if (error) throw error;
  return data === true;
}

function assertQuery(error: unknown): void {
  if (error) throw error;
}

export const getAdminAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => ({
    allowed: await hasRole(context.supabase, context.userId, "admin"),
  }));

export const getChildDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({
      context,
    }): Promise<{ status: "forbidden" } | { status: "unlinked" } | ChildDashboardView> => {
      const { supabase, userId } = context;
      if (!(await hasRole(supabase, userId, "child"))) return { status: "forbidden" };

      const { data: child, error: childError } = await supabase
        .from("children")
        .select("id, display_name")
        .eq("profile_id", userId)
        .maybeSingle();
      assertQuery(childError);
      if (!child) return { status: "unlinked" };

      const [lessonsResult, progressResult, achievementsResult, earnedResult] = await Promise.all([
        supabase
          .from("lessons")
          .select("id, slug, title, sort_order")
          .eq("is_published", true)
          .order("sort_order")
          .limit(100),
        supabase
          .from("user_progress")
          .select("lesson_id, status, progress, stars")
          .eq("child_id", child.id)
          .limit(100),
        supabase
          .from("achievements")
          .select("id, title, sort_order")
          .order("sort_order")
          .limit(100),
        supabase
          .from("child_achievements")
          .select("achievement_id")
          .eq("child_id", child.id)
          .limit(100),
      ]);
      [lessonsResult, progressResult, achievementsResult, earnedResult].forEach((result) =>
        assertQuery(result.error),
      );

      const lessons = lessonsResult.data ?? [];
      const publishedIds = new Set(lessons.map((lesson) => lesson.id));
      const progress = (progressResult.data ?? []).filter((row) => publishedIds.has(row.lesson_id));
      const progressByLesson = new Map(progress.map((row) => [row.lesson_id, row]));
      const earned = new Set((earnedResult.data ?? []).map((row) => row.achievement_id));
      const current =
        lessons.find((lesson) => progressByLesson.get(lesson.id)?.status === "in_progress") ??
        lessons.find((lesson) => progressByLesson.get(lesson.id)?.status !== "completed") ??
        null;
      const totalProgress = progress.reduce((sum, row) => sum + row.progress, 0);

      return {
        status: "ready",
        child: { id: child.id, name: child.display_name },
        stars: progress.reduce((sum, row) => sum + row.stars, 0),
        completedLessons: progress.filter((row) => row.status === "completed").length,
        totalLessons: lessons.length,
        overallProgress: lessons.length ? Math.round(totalProgress / lessons.length) : 0,
        currentLessonSlug: current?.slug ?? null,
        achievements: (achievementsResult.data ?? []).map((achievement) => ({
          id: achievement.id,
          title: achievement.title,
          earned: earned.has(achievement.id),
        })),
      };
    },
  );

export const getParentDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({
      context,
    }): Promise<{ status: "forbidden" } | { status: "ready"; children: ParentChildView[] }> => {
      const { supabase, userId } = context;
      if (!(await hasRole(supabase, userId, "parent"))) return { status: "forbidden" };

      const { data: links, error: linksError } = await supabase
        .from("parent_child_links")
        .select("child_id")
        .eq("parent_id", userId)
        .order("created_at")
        .limit(20);
      assertQuery(linksError);
      const childIds = (links ?? []).map((link) => link.child_id);
      if (!childIds.length) return { status: "ready", children: [] };

      const [
        childrenResult,
        unitsResult,
        lessonsResult,
        progressResult,
        quizzesResult,
        attemptsResult,
      ] = await Promise.all([
        supabase
          .from("children")
          .select("id, display_name")
          .in("id", childIds)
          .order("created_at")
          .limit(20),
        supabase.from("units").select("id, title, sort_order").order("sort_order").limit(100),
        supabase
          .from("lessons")
          .select("id, slug, title, unit_id, sort_order")
          .eq("is_published", true)
          .order("sort_order")
          .limit(100),
        supabase
          .from("user_progress")
          .select("child_id, lesson_id, status, progress, stars, updated_at")
          .in("child_id", childIds)
          .limit(500),
        supabase
          .from("quizzes")
          .select("id, title, lesson_id")
          .eq("is_published", true)
          .order("created_at")
          .limit(100),
        supabase
          .from("quiz_attempts")
          .select("child_id, quiz_id, score, max_score, completed_at, started_at")
          .in("child_id", childIds)
          .order("started_at", { ascending: false })
          .limit(200),
      ]);
      [
        childrenResult,
        unitsResult,
        lessonsResult,
        progressResult,
        quizzesResult,
        attemptsResult,
      ].forEach((result) => assertQuery(result.error));

      const units = unitsResult.data ?? [];
      const lessons = lessonsResult.data ?? [];
      const publishedLessonIds = new Set(lessons.map((lesson) => lesson.id));
      const lessonById = new Map(lessons.map((lesson) => [lesson.id, lesson]));
      const quizzes = quizzesResult.data ?? [];
      const progress = progressResult.data ?? [];
      const attempts = attemptsResult.data ?? [];
      const children = (childrenResult.data ?? []).map((child): ParentChildView => {
        const childProgress = progress.filter(
          (row) => row.child_id === child.id && publishedLessonIds.has(row.lesson_id),
        );
        const progressByLesson = new Map(childProgress.map((row) => [row.lesson_id, row]));
        const childAttempts = attempts.filter((row) => row.child_id === child.id);

        const lessonViews = lessons.map((lesson) => {
          const row = progressByLesson.get(lesson.id);
          return {
            id: lesson.id,
            slug: lesson.slug,
            title: lesson.title,
            status: row?.status ?? "not_started",
            progress: row?.progress ?? 0,
            stars: row?.stars ?? 0,
          };
        });

        const unitViews: UnitProgressView[] = units
          .map((unit) => {
            const unitLessons = lessons.filter((lesson) => lesson.unit_id === unit.id);
            if (!unitLessons.length) return null;
            const unitSum = unitLessons.reduce(
              (sum, lesson) => sum + (progressByLesson.get(lesson.id)?.progress ?? 0),
              0,
            );
            const unitDone = unitLessons.filter(
              (lesson) => progressByLesson.get(lesson.id)?.status === "completed",
            ).length;
            return {
              id: unit.id,
              title: unit.title,
              completedLessons: unitDone,
              totalLessons: unitLessons.length,
              progress: Math.round(unitSum / unitLessons.length),
            };
          })
          .filter((item): item is UnitProgressView => item !== null);

        const quizResults = quizzes.map((quiz) => {
          const completed = childAttempts.filter(
            (row) => row.quiz_id === quiz.id && row.completed_at !== null,
          );
          // Select the BEST completed attempt (consistent with getQuizCatalog / LiveQuizzes)
          const best =
            completed.sort((a, b) => b.score / b.max_score - a.score / a.max_score)[0] ?? null;
          const passed = best ? Math.floor((best.score * 100) / best.max_score) >= 80 : false;
          return {
            id: quiz.id,
            title: quiz.title,
            lessonTitle: lessonById.get(quiz.lesson_id)?.title ?? null,
            score: best?.score ?? null,
            maxScore: best?.max_score ?? null,
            attemptsCount: completed.length,
            passed,
          };
        });

        const timestamps = [
          ...childProgress.map((row) => row.updated_at),
          ...childAttempts.map((row) => row.completed_at ?? row.started_at),
        ].filter((value): value is string => Boolean(value));
        const lastActivityAt = timestamps.length ? (timestamps.sort().at(-1) ?? null) : null;

        // Honest review list derived STRICTLY from real quiz results (<80%) and in-progress lessons
        const lessonsNeedingReview = Array.from(
          new Set([
            ...quizResults
              .filter((quiz) => quiz.score !== null && !quiz.passed && quiz.lessonTitle)
              .map((quiz) => `${quiz.lessonTitle} (أفضل نتيجة في ${quiz.title}: أقل من ٨٠٪)`),
            ...lessonViews
              .filter((lesson) => lesson.status === "in_progress")
              .map((lesson) => `${lesson.title} (قيد الإكمال)`),
          ]),
        );

        return {
          id: child.id,
          name: child.display_name,
          stars: childProgress.reduce((sum, row) => sum + row.stars, 0),
          completedLessons: childProgress.filter((row) => row.status === "completed").length,
          totalLessons: lessons.length,
          overallProgress: lessons.length
            ? Math.round(childProgress.reduce((sum, row) => sum + row.progress, 0) / lessons.length)
            : 0,
          lastActivityAt,
          units: unitViews,
          lessons: lessonViews,
          quizResults,
          lessonsNeedingReview,
        };
      });

      return { status: "ready", children };
    },
  );

const childAccountInput = z.object({
  displayName: z.string().trim().min(1).max(80),
  username: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._-]{2,23}$/),
  password: z.string().min(8).max(72),
});

export const createChildAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(childAccountInput)
  .handler(async ({ data, context }) => {
    if (!(await hasRole(context.supabase, context.userId, "parent"))) throw new Error("غير مصرح");
    const username = normalizeChildUsername(data.username);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: childEmailForUsername(username),
      password: data.password,
      email_confirm: true,
      user_metadata: { role: "child", display_name: data.displayName, username },
    });
    if (createError || !created.user)
      throw new Error("تعذّر إنشاء الحساب. قد يكون اسم المستخدم مستخدمًا بالفعل.");

    const { data: child, error: childError } = await supabaseAdmin
      .from("children")
      .insert({ profile_id: created.user.id, display_name: data.displayName })
      .select("id")
      .single();
    if (childError || !child) {
      await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      throw new Error("تعذّر إنشاء ملف الطفل.");
    }

    const { error: linkError } = await supabaseAdmin
      .from("parent_child_links")
      .insert({ parent_id: context.userId, child_id: child.id });
    if (linkError) {
      await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      throw new Error("تعذّر ربط الطفل بحسابك.");
    }

    return { id: child.id, username, displayName: data.displayName };
  });

export const resetChildPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ childId: z.string().uuid(), password: z.string().min(8).max(72) }))
  .handler(async ({ data, context }) => {
    if (!(await hasRole(context.supabase, context.userId, "parent"))) throw new Error("غير مصرح");
    const { data: link, error: linkError } = await context.supabase
      .from("parent_child_links")
      .select("id")
      .eq("parent_id", context.userId)
      .eq("child_id", data.childId)
      .maybeSingle();
    assertQuery(linkError);
    if (!link) throw new Error("هذا الطفل غير مرتبط بحسابك.");

    const { data: child, error: childError } = await context.supabase
      .from("children")
      .select("profile_id")
      .eq("id", data.childId)
      .single();
    assertQuery(childError);
    if (!child) throw new Error("ملف الطفل غير موجود.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.updateUserById(child.profile_id, {
      password: data.password,
    });
    if (error) throw new Error("تعذّر تغيير كلمة مرور الطفل.");
    return { success: true };
  });
