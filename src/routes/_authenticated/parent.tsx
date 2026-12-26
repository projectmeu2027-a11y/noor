import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { BookOpen, Lightbulb, ListChecks, ShieldCheck, Star, Volume2 } from "lucide-react";

import { AppShell } from "@/components/noor/AppShell";
import { AccessDenied } from "@/components/noor/AccessDenied";
import { AudioControlsBar } from "@/components/noor/AudioControlsBar";
import { buttonStyles } from "@/components/noor/button-styles";
import { NoorVoiceButton } from "@/components/noor/NoorVoiceButton";
import { Card, NoticeBanner, PageHeader, ProgressBar, StatCard } from "@/components/noor/ui-bits";
import { toArabicDigits } from "@/lib/arabic";
import { stopAudio } from "@/lib/audio";
import { parentDashboardQueryOptions } from "@/lib/dashboard-queries";
import {
  NOOR_MISSING_VOICE_SCRIPTS,
  NOOR_OFFICIAL_VOICE_PROFILE,
  NOOR_VOICE_CLIP_LIST,
} from "@/lib/noor-voice-registry";
import { createChildAccount, resetChildPassword, type ParentChildView } from "@/lib/noor.functions";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/parent")({
  loader: ({ context }) => context.queryClient.ensureQueryData(parentDashboardQueryOptions),
  head: () => ({
    meta: pageMeta(
      "لوحة ولي الأمر",
      "متابعة أطفالك المرتبطين بحسابك وإنشاء حساباتهم وإدارة كلمات مرورهم.",
    ),
  }),
  component: ParentDashboard,
});

const statusLabel = {
  not_started: "لم يبدأ",
  in_progress: "قيد التعلّم",
  completed: "مكتمل",
} as const;
const fieldClass =
  "mt-2 block min-h-14 w-full rounded-2xl border-2 border-input bg-card px-4 text-lg text-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";

function formatActivityDate(iso: string | null): string {
  if (!iso) return "لا يوجد نشاط مسجّل بعد";
  try {
    return new Intl.DateTimeFormat("ar-JO", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function recommendationsFor(child: ParentChildView): string[] {
  const recommendations: string[] = [];
  if (child.lessonsNeedingReview.length > 0) {
    recommendations.push(`يُفضّل مراجعة: ${child.lessonsNeedingReview.slice(0, 2).join("، ")}.`);
  }
  if (child.completedLessons === 0) {
    recommendations.push("ابدأ مع طفلك بالدرس الأول وخصّص وقتًا قصيرًا للقراءة والاستماع.");
  } else {
    recommendations.push("راجع مع طفلك آخر درس قبل الانتقال إلى الدرس التالي.");
  }
  if (child.quizResults.every((quiz) => quiz.score === null)) {
    recommendations.push(
      "بعد إكمال الدرس، شجّع طفلك على حل الاختبار القصير للحصول على النجوم الرسمية.",
    );
  } else {
    recommendations.push("النجوم الرسمية تُحتسب فقط من أفضل نتيجة في الاختبارات (٨٠٪ فأكثر).");
  }
  return recommendations;
}

function ParentDashboard() {
  const { data } = useSuspenseQuery(parentDashboardQueryOptions);
  const queryClient = useQueryClient();
  const createChild = useServerFn(createChildAccount);
  const resetPassword = useServerFn(resetChildPassword);
  const [selectedChildId, setSelectedChildId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [childPassword, setChildPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, []);

  if (data.status === "forbidden")
    return (
      <AppShell>
        <AccessDenied />
      </AppShell>
    );
  const selected = data.children.find((child) => child.id === selectedChildId) ?? data.children[0];

  async function refreshChildren() {
    await queryClient.invalidateQueries({ queryKey: ["parent-dashboard"] });
  }

  async function addChild(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const child = await createChild({ data: { displayName, username, password: childPassword } });
      setSelectedChildId(child.id);
      setDisplayName("");
      setUsername("");
      setChildPassword("");
      setMessage(`تم إنشاء حساب ${child.displayName} وربطه بحسابك.`);
      await refreshChildren();
    } catch {
      setError("تعذّر إنشاء الحساب. جرّب اسم مستخدم آخر وتحقق من كلمة المرور.");
    } finally {
      setLoading(false);
    }
  }

  async function changeChildPassword(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    setLoading(true);
    setError("");
    setMessage("");
    try {
      await resetPassword({ data: { childId: selected.id, password: newPassword } });
      setNewPassword("");
      setMessage(`تم تغيير كلمة مرور ${selected.name}.`);
    } catch {
      setError("تعذّر تغيير كلمة المرور. حاول مرة أخرى.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell>
      <PageHeader
        title="لوحة ولي الأمر"
        subtitle={
          selected
            ? `متابعة تقدّم ${selected.name} في القراءة.`
            : "أنشئ حساب طفلك الأول لبدء رحلة التعلّم."
        }
      />

      <Card className="mb-8">
        <h2 className="text-2xl font-extrabold text-foreground">إضافة حساب طفل</h2>
        <p className="mt-1 text-muted-foreground">
          استخدم أحرفًا إنجليزية وأرقامًا لاسم المستخدم، وكلمة مرور من ٨ خانات على الأقل.
        </p>
        <form className="mt-5 grid gap-4 md:grid-cols-3" onSubmit={addChild}>
          <label className="block font-bold text-foreground">
            اسم الطفل
            <input
              required
              maxLength={80}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              className={fieldClass}
              autoComplete="off"
            />
          </label>
          <label className="block font-bold text-foreground">
            اسم المستخدم
            <input
              required
              minLength={3}
              maxLength={24}
              pattern="[A-Za-z0-9][A-Za-z0-9._-]{2,23}"
              dir="ltr"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className={fieldClass}
              autoComplete="off"
            />
          </label>
          <label className="block font-bold text-foreground">
            كلمة المرور
            <input
              type="password"
              required
              minLength={8}
              maxLength={72}
              value={childPassword}
              onChange={(event) => setChildPassword(event.target.value)}
              className={fieldClass}
              autoComplete="new-password"
            />
          </label>
          <button type="submit" disabled={loading} className={cn(buttonStyles(), "md:col-span-3")}>
            {loading ? "يرجى الانتظار…" : "إنشاء حساب الطفل"}
          </button>
        </form>
        {message && (
          <p role="status" className="mt-4 font-bold text-primary">
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 font-bold text-destructive">
            {error}
          </p>
        )}
      </Card>

      {data.children.length > 1 && (
        <label className="mb-6 block max-w-md font-bold text-foreground">
          اختر الطفل
          <select
            value={selected?.id ?? ""}
            onChange={(event) => setSelectedChildId(event.target.value)}
            className={fieldClass}
          >
            {data.children.map((child) => (
              <option key={child.id} value={child.id}>
                {child.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {!selected ? (
        <NoticeBanner title="لا يوجد أطفال مرتبطون بهذا الحساب">
          استخدم نموذج إضافة حساب طفل أعلاه؛ لن تظهر لك بيانات أي طفل آخر.
        </NoticeBanner>
      ) : (
        <>
          <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4" aria-label="ملخّص التقدّم">
            <StatCard
              icon={<BookOpen />}
              label="الدروس المكتملة"
              value={`${toArabicDigits(selected.completedLessons)} من ${toArabicDigits(selected.totalLessons)}`}
            />
            <StatCard
              icon={<Star />}
              label="النجوم الرسمية"
              value={toArabicDigits(selected.stars)}
            />
            <StatCard
              icon={<ListChecks />}
              label="اختبارات مُنجزة"
              value={toArabicDigits(
                selected.quizResults.filter((quiz) => quiz.score !== null).length,
              )}
            />
            <StatCard
              icon={<Lightbulb />}
              label="آخر نشاط مسجّل"
              value={formatActivityDate(selected.lastActivityAt)}
            />
          </section>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="mb-4 text-2xl font-extrabold text-foreground">تقدّم الطفل</h2>
              <ProgressBar value={selected.overallProgress} label="التقدّم العام" />

              {selected.units.length > 0 && (
                <>
                  <h3 className="mb-3 mt-6 text-xl font-bold text-foreground">
                    التقدّم في كل وحدة / مستوى
                  </h3>
                  <ul className="space-y-3">
                    {selected.units.map((unit) => (
                      <li key={unit.id} className="rounded-2xl bg-secondary/50 p-4">
                        <ProgressBar
                          value={unit.progress}
                          label={`${unit.title} (${toArabicDigits(unit.completedLessons)}/${toArabicDigits(unit.totalLessons)})`}
                        />
                      </li>
                    ))}
                  </ul>
                </>
              )}

              <h3 className="mb-3 mt-6 text-xl font-bold text-foreground">إكمال الدروس</h3>
              <ul className="space-y-3">
                {selected.lessons.map((lesson) => (
                  <li key={lesson.id} className="rounded-2xl bg-muted p-4">
                    <ProgressBar
                      value={lesson.progress}
                      label={`${lesson.title} · ${statusLabel[lesson.status]}`}
                    />
                  </li>
                ))}
              </ul>
            </Card>

            <div className="space-y-6">
              <Card>
                <h2 className="mb-2 text-2xl font-extrabold text-foreground">
                  نتائج الاختبارات (أفضل نتيجة)
                </h2>
                <p className="mb-4 text-sm text-muted-foreground">
                  يُعتمد أفضل إنجاز لكل اختبار بنسبة نجاح ٨٠٪ فأكثر.
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-start">
                    <thead>
                      <tr className="border-b border-border text-muted-foreground">
                        <th scope="col" className="py-2 text-start font-bold">
                          الاختبار
                        </th>
                        <th scope="col" className="py-2 text-start font-bold">
                          أفضل نتيجة
                        </th>
                        <th scope="col" className="py-2 text-start font-bold">
                          المحاولات
                        </th>
                        <th scope="col" className="py-2 text-start font-bold">
                          الحالة
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.quizResults.map((quiz) => (
                        <tr key={quiz.id} className="border-b border-border last:border-0">
                          <td className="py-3 font-bold text-foreground">{quiz.title}</td>
                          <td className="py-3 text-foreground">
                            {quiz.score !== null && quiz.maxScore !== null
                              ? `${toArabicDigits(quiz.score)} من ${toArabicDigits(quiz.maxScore)}`
                              : "لم يُحلّ بعد"}
                          </td>
                          <td className="py-3 text-foreground">
                            {toArabicDigits(quiz.attemptsCount)}
                          </td>
                          <td className="py-3 text-sm font-bold text-primary">
                            {quiz.score === null ? "—" : quiz.passed ? "مُجتاز" : "يحتاج مراجعة"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              <Card>
                <h2 className="mb-4 text-2xl font-extrabold text-foreground">
                  توصيات ومهارات للمراجعة
                </h2>
                <ul className="space-y-3">
                  {recommendationsFor(selected).map((text) => (
                    <li
                      key={text}
                      className="flex items-start gap-3 rounded-2xl bg-accent p-4 text-accent-foreground"
                    >
                      <Lightbulb className="mt-1 size-6 shrink-0" aria-hidden="true" />
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 rounded-2xl bg-muted p-3 text-xs font-medium text-muted-foreground">
                  ملاحظة: نتائج الألعاب التفاعلية تُحفظ مؤقتًا على متصفح الطفل فقط ولا تظهر هنا حتى
                  اعتماد إنشاء جدول game_attempts في Supabase.
                </p>
              </Card>
            </div>
          </div>

          <Card className="mt-8">
            <h2 className="text-2xl font-extrabold text-foreground">إدارة دخول {selected.name}</h2>
            <form className="mt-4 flex flex-wrap items-end gap-4" onSubmit={changeChildPassword}>
              <label className="block min-w-64 flex-1 font-bold text-foreground">
                كلمة مرور جديدة للطفل
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  className={fieldClass}
                  autoComplete="new-password"
                />
              </label>
              <button
                type="submit"
                disabled={loading}
                className={buttonStyles({ variant: "outline" })}
              >
                تغيير كلمة مرور الطفل
              </button>
            </form>
          </Card>
        </>
      )}

      <Card className="mt-8 space-y-5">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-extrabold text-foreground">
            <Volume2 className="size-6 text-primary" aria-hidden="true" />
            {NOOR_OFFICIAL_VOICE_PROFILE.label}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            جميع المقاطع الصوتية في المنصة مستخرجة حرفيًا من التسجيل الرسمي الوحيد لنور (
            {NOOR_OFFICIAL_VOICE_PROFILE.format} ·{" "}
            {toArabicDigits(NOOR_OFFICIAL_VOICE_PROFILE.durationSec)} ث) دون أي صوت متصفح أو ذكاء
            اصطناعي بديل.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <AudioControlsBar clipId="welcome_full" playLabel="تشغيل رسالة الترحيب الكاملة (MP3)" />
          <p className="text-xs font-medium text-muted-foreground">
            تُحفظ إعدادات مستوى الصوت وكتمه محليًا على هذا الجهاز.
          </p>
        </div>

        <div className="space-y-3 rounded-2xl border border-border bg-secondary/35 p-4">
          <h3 className="font-display text-base font-extrabold text-foreground">
            المقاطع الرسمية المعتمدة المتوفرة ({toArabicDigits(NOOR_VOICE_CLIP_LIST.length)} مقاطع)
          </h3>
          <div className="grid gap-3 md:grid-cols-2">
            {NOOR_VOICE_CLIP_LIST.map((clip) => (
              <div
                key={clip.id}
                className="flex flex-col justify-between gap-2 rounded-2xl bg-card p-3 shadow-soft"
              >
                <div>
                  <p className="font-display text-sm font-bold text-foreground">«{clip.text}»</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {clip.intendedUse} · {toArabicDigits(clip.durationSec)} ث
                  </p>
                </div>
                <div className="flex justify-end">
                  <NoorVoiceButton clipId={clip.id} label="استماع" size="sm" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <details className="rounded-2xl border border-border bg-accent/50 p-4">
          <summary className="cursor-pointer font-display text-sm font-extrabold text-accent-foreground">
            العبارات المتبقية التي تحتاج تسجيلًا مستقبليًا بنفس صوت نور الرسمي (
            {toArabicDigits(NOOR_MISSING_VOICE_SCRIPTS.length)} بنود)
          </summary>
          <ul className="mt-3 space-y-2 text-xs text-foreground">
            {NOOR_MISSING_VOICE_SCRIPTS.map((item) => (
              <li key={item.id} className="rounded-xl bg-card p-3">
                <p className="font-display font-bold text-primary">
                  {item.category} — {item.whereUsed}
                </p>
                <p className="mt-1">{item.text}</p>
                <p className="mt-1 text-muted-foreground" dir="ltr">
                  public/audio/noor/{item.suggestedFilename}
                </p>
              </li>
            ))}
          </ul>
        </details>

        <div className="flex items-start gap-3 rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          <p>
            حماية الخصوصية: تسجيلات صوت الطفل داخل التدريب تبقى في ذاكرة المتصفح المؤقتة فقط ولا
            تُرفع لأي خادم، والمساعدة نور تعمل بمحرك قواعد محلي لا يرسل رسائل الطفل لطرف ثالث.
          </p>
        </div>
      </Card>
    </AppShell>
  );
}
