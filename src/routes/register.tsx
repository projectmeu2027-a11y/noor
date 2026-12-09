import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";

import { AppShell } from "@/components/noor/AppShell";
import { buttonStyles } from "@/components/noor/button-styles";
import { Mascot } from "@/components/noor/Mascot";
import { Card, NoticeBanner } from "@/components/noor/ui-bits";
import { supabase } from "@/integrations/supabase/client";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/register")({
  head: () => ({ meta: pageMeta("حساب جديد", "إنشاء حساب حقيقي لولي الأمر ثم إضافة حسابات الأطفال من لوحته.") }),
  component: RegisterPage,
});

const fieldClass =
  "mt-2 block min-h-14 w-full rounded-2xl border-2 border-input bg-card px-4 text-lg text-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";

function RegisterPage() {
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [checkEmail, setCheckEmail] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { role: "parent", display_name: displayName.trim() },
      },
    });
    setLoading(false);
    if (signUpError) {
      setError("تعذّر إنشاء الحساب. تحقق من البريد وكلمة المرور، أو جرّب بريدًا آخر.");
      return;
    }
    if (!data.session) {
      setCheckEmail(true);
      return;
    }
    await navigate({ to: "/parent", replace: true });
  }

  return (
    <AppShell>
      <div className="mx-auto grid max-w-4xl items-center gap-8 md:grid-cols-[auto_minmax(0,1fr)]">
        <Mascot priority float className="mx-auto w-48 md:w-64" />
        <Card>
          <h1 className="text-3xl font-extrabold text-foreground">إنشاء حساب ولي أمر</h1>
          <p className="mt-1 text-muted-foreground">بعد إنشاء حسابك، يمكنك إضافة طفلك وتحديد اسم المستخدم وكلمة المرور له.</p>

          {checkEmail ? (
            <div className="mt-5">
              <NoticeBanner title="تحقق من بريدك">افتح رابط التأكيد ثم سجّل الدخول إلى لوحة ولي الأمر.</NoticeBanner>
            </div>
          ) : (
            <form className="mt-5 grid gap-4" onSubmit={submit}>
              <label className="block font-bold text-foreground">
                اسم ولي الأمر
                <input type="text" required maxLength={80} value={displayName} onChange={(event) => setDisplayName(event.target.value)} className={fieldClass} autoComplete="name" />
              </label>
              <label className="block font-bold text-foreground">
                البريد الإلكتروني
                <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className={fieldClass} autoComplete="email" />
              </label>
              <label className="block font-bold text-foreground">
                كلمة المرور
                <input type="password" required minLength={8} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} className={fieldClass} autoComplete="new-password" />
              </label>
              {error && <p role="alert" className="font-bold text-destructive">{error}</p>}
              <button type="submit" disabled={loading} className={cn(buttonStyles({ size: "lg" }), "w-full")}>
                {loading ? "جارٍ إنشاء الحساب…" : "إنشاء الحساب"}
              </button>
            </form>
          )}

          <p className="mt-5 text-foreground">
            لديك حساب؟{" "}
            <Link to="/login" search={{ role: "parent" }} className="font-bold text-primary underline">
              تسجيل الدخول
            </Link>
          </p>
        </Card>
      </div>
    </AppShell>
  );
}
