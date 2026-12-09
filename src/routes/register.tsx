import { createFileRoute, Link } from "@tanstack/react-router";

import { AppShell } from "@/components/noor/AppShell";
import { buttonStyles } from "@/components/noor/button-styles";
import { Mascot } from "@/components/noor/Mascot";
import { Card, NoticeBanner } from "@/components/noor/ui-bits";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/register")({
  head: () => ({ meta: pageMeta("حساب جديد", "واجهة إنشاء حساب جديد لولي الأمر وطفله في منصة نور.") }),
  component: RegisterPage,
});

const fieldClass =
  "mt-2 block min-h-14 w-full rounded-2xl border-2 border-input bg-card px-4 text-lg text-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";

function RegisterPage() {
  return (
    <AppShell>
      <div className="mx-auto grid max-w-4xl items-center gap-8 md:grid-cols-[auto_minmax(0,1fr)]">
        <Mascot priority float className="mx-auto w-48 md:w-64" />
        <Card>
          <h1 className="text-3xl font-extrabold text-foreground">إنشاء حساب جديد</h1>
          <p className="mt-1 text-muted-foreground">ينشئ ولي الأمر الحساب ثم يضيف طفله.</p>

          <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={(e) => e.preventDefault()}>
            <label className="block font-bold text-foreground">
              اسم ولي الأمر
              <input type="text" className={fieldClass} autoComplete="off" />
            </label>
            <label className="block font-bold text-foreground">
              اسم الطفل
              <input type="text" className={fieldClass} autoComplete="off" />
            </label>
            <label className="block font-bold text-foreground sm:col-span-2">
              البريد الإلكتروني
              <input type="email" className={fieldClass} autoComplete="off" />
            </label>
            <label className="block font-bold text-foreground sm:col-span-2">
              كلمة المرور
              <input type="password" className={fieldClass} autoComplete="off" />
            </label>
            <button
              type="submit"
              disabled
              className={cn(buttonStyles({ size: "lg" }), "w-full sm:col-span-2")}
            >
              إنشاء الحساب (غير مفعّل بعد)
            </button>
          </form>

          <div className="mt-5">
            <NoticeBanner title="إنشاء الحسابات غير مفعّل بعد">
              هذه واجهة للعرض فقط ولا تحفظ أي بيانات.
            </NoticeBanner>
          </div>

          <p className="mt-5 text-foreground">
            لديك حساب؟{" "}
            <Link to="/login" className="font-bold text-primary underline">
              تسجيل الدخول
            </Link>
          </p>
        </Card>
      </div>
    </AppShell>
  );
}
