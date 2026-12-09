import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";

import { AppShell } from "@/components/noor/AppShell";
import { buttonStyles } from "@/components/noor/button-styles";
import { Mascot } from "@/components/noor/Mascot";
import { Card, NoticeBanner } from "@/components/noor/ui-bits";
import { supabase } from "@/integrations/supabase/client";
import { childEmailForUsername, safeInternalPath } from "@/lib/child-auth";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

type LoginSearch = { role?: "child" | "parent"; redirect?: string };

function parseSearch(search: Record<string, unknown>): LoginSearch {
  const role = search["role"] === "parent" ? "parent" : search["role"] === "child" ? "child" : undefined;
  const redirect = safeInternalPath(search["redirect"]);
  return { ...(role ? { role } : {}), ...(redirect ? { redirect } : {}) };
}

export const Route = createFileRoute("/login")({
  validateSearch: parseSearch,
  head: () => ({ meta: pageMeta("تسجيل الدخول", "تسجيل دخول الطفل باسم المستخدم أو ولي الأمر بالبريد الإلكتروني.") }),
  component: LoginPage,
});

const fieldClass =
  "mt-2 block min-h-14 w-full rounded-2xl border-2 border-input bg-card px-4 text-lg text-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";

function LoginPage() {
  const { role: requestedRole, redirect } = Route.useSearch();
  const navigate = useNavigate();
  const [role, setRole] = useState<"child" | "parent">(requestedRole ?? "child");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const email = role === "child" ? childEmailForUsername(identifier) : identifier.trim();
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError || !signInData.user) {
      setLoading(false);
      setError("بيانات الدخول غير صحيحة. تحقق منها وحاول مرة أخرى.");
      return;
    }

    const { data: roleRows, error: rolesError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", signInData.user.id)
      .limit(10);
    if (rolesError) {
      await supabase.auth.signOut();
      setLoading(false);
      setError("تعذّر التحقق من نوع الحساب. حاول مرة أخرى.");
      return;
    }
    const roles = (roleRows ?? []).map((row) => row.role);
    if (role === "child" && !roles.includes("child")) {
      await supabase.auth.signOut();
      setLoading(false);
      setError("هذا ليس حساب طفل. اختر «ولي أمر» للدخول بالبريد الإلكتروني.");
      return;
    }

    const target = safeInternalPath(redirect);
    setLoading(false);
    if (target === "/admin" && roles.includes("admin")) {
      await navigate({ to: "/admin", replace: true });
    } else if (target === "/parent" && roles.includes("parent")) {
      await navigate({ to: "/parent", replace: true });
    } else if (target === "/child" && roles.includes("child")) {
      await navigate({ to: "/child", replace: true });
    } else if (roles.includes("parent")) {
      await navigate({ to: "/parent", replace: true });
    } else if (roles.includes("child")) {
      await navigate({ to: "/child", replace: true });
    } else if (roles.includes("admin")) {
      await navigate({ to: "/admin", replace: true });
    } else {
      await navigate({ to: "/", replace: true });
    }
  }

  return (
    <AppShell>
      <div className="mx-auto grid max-w-4xl items-center gap-8 md:grid-cols-[auto_minmax(0,1fr)]">
        <Mascot priority float className="mx-auto w-48 md:w-64" />
        <Card>
          <h1 className="text-3xl font-extrabold text-foreground">تسجيل الدخول</h1>
          <p className="mt-1 text-muted-foreground">مرحبًا بعودتك! من يريد الدخول؟</p>

          <div className="mt-5 grid grid-cols-2 gap-3" role="group" aria-label="نوع الحساب">
            {([["child", "طفل"], ["parent", "ولي أمر"]] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={role === value}
                onClick={() => { setRole(value); setError(""); }}
                className={cn(
                  "min-h-14 rounded-2xl border-2 font-display text-lg font-bold transition-colors",
                  role === value ? "border-primary bg-secondary text-primary" : "border-border bg-card text-foreground hover:bg-muted",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <form className="mt-5 space-y-4" onSubmit={submit}>
            <label className="block font-bold text-foreground">
              {role === "child" ? "اسم المستخدم" : "البريد الإلكتروني"}
              <input
                type={role === "child" ? "text" : "email"}
                required
                dir={role === "child" ? "ltr" : undefined}
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                className={fieldClass}
                autoComplete="username"
              />
            </label>
            <label className="block font-bold text-foreground">
              كلمة المرور
              <input
                type="password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={fieldClass}
                autoComplete="current-password"
              />
            </label>
            {error && <p role="alert" className="font-bold text-destructive">{error}</p>}
            <button type="submit" disabled={loading} className={cn(buttonStyles({ size: "lg" }), "w-full")}>
              {loading ? "جارٍ الدخول…" : "دخول"}
            </button>
          </form>

          <div className="mt-5">
            <NoticeBanner title={role === "child" ? "حساب الطفل ينشئه ولي الأمر" : "استعادة كلمة المرور"}>
              {role === "child"
                ? "اسم المستخدم وكلمة المرور يحددهما ولي الأمر، ويمكنه تغيير كلمة المرور من لوحته."
                : "إذا نسيت كلمة المرور، يمكنك طلب رابط آمن إلى بريدك الإلكتروني."}
            </NoticeBanner>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            {role === "parent" && (
              <Link to="/forgot-password" className={buttonStyles({ variant: "gold" })}>
                نسيت كلمة المرور؟
              </Link>
            )}
            <Link to="/register" className={buttonStyles({ variant: "outline" })}>
              إنشاء حساب ولي أمر
            </Link>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
