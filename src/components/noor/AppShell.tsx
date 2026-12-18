import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, Menu, X } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { OFFICIAL_NOOR_DEFAULT_IMAGE } from "@/lib/noor-states";
import { cn } from "@/lib/utils";
import { buttonStyles } from "./button-styles";

const childNav = [
  { to: "/", label: "الرئيسية" },
  { to: "/child", label: "لوحتي" },
  { to: "/letters", label: "الحروف" },
  { to: "/journey", label: "رحلة التعلم" },
  { to: "/lessons", label: "الدروس" },
  { to: "/games", label: "الألعاب" },
  { to: "/quizzes", label: "الاختبارات" },
  { to: "/assistant", label: "المساعدة نور" },
] as const;

const publicAdultNav = [
  { to: "/noor-preview", label: "معاينة نور" },
  { to: "/parent", label: "لوحة ولي الأمر" },
  { to: "/login", label: "تسجيل الدخول" },
  { to: "/register", label: "حساب جديد" },
] as const;

type NavigationItem = { to: string; label: string };

function Logo() {
  return (
    <Link
      to="/"
      className="flex shrink-0 items-center gap-2 whitespace-nowrap"
      aria-label="نور – الصفحة الرئيسية"
    >
      <img
        src={OFFICIAL_NOOR_DEFAULT_IMAGE}
        alt=""
        width={44}
        height={44}
        className="size-11 rounded-2xl object-cover shadow-soft ring-2 ring-primary/20"
      />
      <span className="font-display text-2xl font-black text-primary">نور</span>
    </Link>
  );
}

function useAccountNavigation() {
  const { user, isLoading } = useAuth();
  const { data: roles = [] } = useQuery({
    queryKey: ["auth-roles", user?.id],
    enabled: Boolean(user),
    staleTime: 60_000,
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .limit(10);
      if (error) return [];
      return data.map((row) => row.role);
    },
  });

  const accountNav: NavigationItem[] = user
    ? [
        { to: "/noor-preview", label: "معاينة نور" },
        ...(roles.includes("parent") ? [{ to: "/parent", label: "لوحة ولي الأمر" }] : []),
        ...(roles.includes("admin") ? [{ to: "/admin", label: "لوحة الإدارة" }] : []),
      ]
    : [...publicAdultNav];

  return { user, isLoading, roles, accountNav };
}

function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isLoading, roles, accountNav } = useAccountNavigation();

  async function signOut() {
    setSigningOut(true);
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    setOpen(false);
    setSigningOut(false);
    await navigate({ to: "/auth", search: {}, replace: true });
  }

  const menuItems = [...childNav, ...accountNav].filter(
    (item, index, all) => all.findIndex((candidate) => candidate.to === item.to) === index,
  );

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Logo />
        <nav aria-label="التنقل الرئيسي" className="hidden items-center gap-1 xl:flex">
          {childNav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to === "/" }}
              className="shrink-0 whitespace-nowrap rounded-full px-3 py-2 font-display text-sm font-bold text-foreground transition-colors hover:bg-secondary 2xl:px-4 2xl:text-base"
              activeProps={{ className: "bg-secondary text-primary" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          {(!user || roles.includes("parent")) && (
            <Link
              to="/parent"
              className={cn(
                buttonStyles({ variant: "outline", size: "sm" }),
                "hidden shrink-0 whitespace-nowrap sm:inline-flex",
              )}
            >
              ولي الأمر
            </Link>
          )}
          {user ? (
            <button
              type="button"
              onClick={signOut}
              disabled={signingOut}
              className={cn(
                buttonStyles({ size: "sm" }),
                "hidden shrink-0 whitespace-nowrap sm:inline-flex",
              )}
            >
              <LogOut aria-hidden="true" />
              {signingOut ? "جارٍ الخروج…" : "خروج"}
            </button>
          ) : !isLoading ? (
            <Link
              to="/login"
              className={cn(
                buttonStyles({ size: "sm" }),
                "hidden shrink-0 whitespace-nowrap sm:inline-flex",
              )}
            >
              دخول
            </Link>
          ) : null}
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? "إغلاق القائمة" : "فتح القائمة"}
            className="flex size-12 items-center justify-center rounded-full bg-secondary text-primary xl:hidden"
          >
            {open ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          id="site-menu"
          aria-label="قائمة الصفحات"
          className="border-t border-border bg-background px-4 pb-5 pt-3 xl:hidden"
        >
          <ul className="mx-auto grid max-w-7xl gap-2 sm:grid-cols-2">
            {menuItems.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  onClick={() => setOpen(false)}
                  activeOptions={{ exact: item.to === "/" }}
                  className="block rounded-2xl bg-card px-5 py-3 font-display text-lg font-bold text-foreground shadow-soft"
                  activeProps={{ className: "text-primary ring-2 ring-primary/40" }}
                >
                  {item.label}
                </Link>
              </li>
            ))}
            {user && (
              <li>
                <button
                  type="button"
                  onClick={signOut}
                  disabled={signingOut}
                  className="w-full rounded-2xl bg-card px-5 py-3 text-start font-display text-lg font-bold text-foreground shadow-soft"
                >
                  {signingOut ? "جارٍ الخروج…" : "تسجيل الخروج"}
                </button>
              </li>
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}

function SiteFooter() {
  const { accountNav } = useAccountNavigation();
  return (
    <footer className="mt-16 border-t border-border bg-secondary/50">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-muted-foreground">
            منصة تفاعلية لتعليم القراءة العربية لطلبة الصف الأول في الأردن.
          </p>
        </div>
        <nav aria-label="صفحات الطفل">
          <h2 className="mb-3 text-lg font-bold text-foreground">للأطفال</h2>
          <ul className="grid grid-cols-2 gap-2">
            {childNav.slice(1).map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="font-medium text-foreground hover:text-primary hover:underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="صفحات الكبار">
          <h2 className="mb-3 text-lg font-bold text-foreground">للأهل والإدارة</h2>
          <ul className="grid grid-cols-2 gap-2">
            {accountNav.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="font-medium text-foreground hover:text-primary hover:underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <p className="border-t border-border px-4 py-4 text-center text-sm text-muted-foreground">
        نور – القراءة العربية الذكية · مشروع تخرّج
      </p>
    </footer>
  );
}

/** Header, page body and footer shared by every page. */
export function AppShell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main
        className={cn("flex-1", !wide && "mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10")}
      >
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
