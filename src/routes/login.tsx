import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { AppShell } from "@/components/noor/AppShell";
import { buttonStyles } from "@/components/noor/button-styles";
import { Mascot } from "@/components/noor/Mascot";
import { Card, NoticeBanner } from "@/components/noor/ui-bits";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

type LoginSearch = { role?: "child" | "parent" };

/** The home page sends parents here with ?role=parent. */
function parseSearch(search: Record<string, unknown>): LoginSearch {
  return search["role"] === "parent" ? { role: "parent" } : {};
}

export const Route = createFileRoute("/login")({
  validateSearch: parseSearch,
  head: () => ({ meta: pageMeta("تسجيل الدخول", "واجهة تسجيل الدخول إلى منصة نور للأطفال وأولياء الأمور.") }),
  component: LoginPage,
});

const fieldClass =
  "mt-2 block min-h-14 w-full rounded-2xl border-2 border-input bg-card px-4 text-lg text-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";

function LoginPage() {
  const { role: requestedRole } = Route.useSearch();
  const [role, setRole] = useState<"child" | "parent">(requestedRole ?? "child");

  return (
    <AppShell>
      <div className="mx-auto grid max-w-4xl items-center gap-8 md:grid-cols-[auto_minmax(0,1fr)]">
        <Mascot priority float className="mx-auto w-48 md:w-64" />
        <Card>
          <h1 className="text-3xl font-extrabold text-foreground">تسجيل الدخول</h1>
          <p className="mt-1 text-muted-foreground">مرحبًا بعودتك! من يريد الدخول؟</p>

          <div className="mt-5 grid grid-cols-2 gap-3" role="group" aria-label="نوع الحساب">
            {(
              [
                ["child", "طفل"],
                ["parent", "ولي أمر"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={role === value}
                onClick={() => setRole(value)}
                className={cn(
                  "min-h-14 rounded-2xl border-2 font-display text-lg font-bold transition-colors",
                  role === value
                    ? "border-primary bg-secondary text-primary"
                    : "border-border bg-card text-foreground hover:bg-muted",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <form className="mt-5 space-y-4" onSubmit={(e) => e.preventDefault()}>
            <label className="block font-bold text-foreground">
              {role === "child" ? "اسم المستخدم" : "البريد الإلكتروني"}
              <input type={role === "child" ? "text" : "email"} className={fieldClass} autoComplete="off" />
            </label>
            <label className="block font-bold text-foreground">
              كلمة المرور
              <input type="password" className={fieldClass} autoComplete="off" />
            </label>
            <button type="submit" disabled className={cn(buttonStyles({ size: "lg" }), "w-full")}>
              دخول (غير مفعّل بعد)
            </button>
          </form>

          <div className="mt-5">
            <NoticeBanner title="تسجيل الدخول غير مفعّل بعد">
              هذه واجهة للعرض فقط ولا تحفظ أي بيانات. يمكنك معاينة الصفحات مباشرة.
            </NoticeBanner>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to={role === "child" ? "/child" : "/parent"}
              className={buttonStyles({ variant: "gold" })}
            >
              {role === "child" ? "معاينة لوحة الطفل" : "معاينة لوحة ولي الأمر"}
            </Link>
            <Link to="/register" className={buttonStyles({ variant: "outline" })}>
              إنشاء حساب جديد
            </Link>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
