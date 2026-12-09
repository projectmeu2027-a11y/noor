import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";

import { AppShell } from "@/components/noor/AppShell";
import { buttonStyles } from "@/components/noor/button-styles";
import { Mascot } from "@/components/noor/Mascot";
import { Card, NoticeBanner } from "@/components/noor/ui-bits";
import { supabase } from "@/integrations/supabase/client";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: pageMeta("كلمة مرور جديدة", "تعيين كلمة مرور جديدة لحساب ولي الأمر بعد رابط الاستعادة.") }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    if (hash.get("type") === "recovery") setReady(true);
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (updateError) {
      setError("تعذّر تعيين كلمة المرور. اطلب رابط استعادة جديدًا وحاول مرة أخرى.");
      return;
    }
    await navigate({ to: "/parent", replace: true });
  }

  return (
    <AppShell>
      <div className="mx-auto grid max-w-4xl items-center gap-8 md:grid-cols-[auto_minmax(0,1fr)]">
        <Mascot priority float className="mx-auto w-48 md:w-64" />
        <Card>
          <h1 className="text-3xl font-extrabold text-foreground">تعيين كلمة مرور جديدة</h1>
          {ready ? (
            <form className="mt-5 space-y-4" onSubmit={submit}>
              <label className="block font-bold text-foreground">
                كلمة المرور الجديدة
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="mt-2 block min-h-14 w-full rounded-2xl border-2 border-input bg-card px-4 text-lg text-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                  autoComplete="new-password"
                />
              </label>
              {error && <p role="alert" className="font-bold text-destructive">{error}</p>}
              <button type="submit" disabled={loading} className={cn(buttonStyles({ size: "lg" }), "w-full")}>
                {loading ? "جارٍ الحفظ…" : "حفظ كلمة المرور"}
              </button>
            </form>
          ) : (
            <div className="mt-5">
              <NoticeBanner title="رابط الاستعادة مطلوب">
                افتح هذه الصفحة من الرابط الذي يصل إلى بريدك، أو اطلب رابطًا جديدًا.
              </NoticeBanner>
              <Link to="/forgot-password" className={cn(buttonStyles({ variant: "outline" }), "mt-5")}>
                طلب رابط استعادة
              </Link>
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
