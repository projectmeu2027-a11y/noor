import { useState, type KeyboardEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { BookOpen, CircleHelp, Gamepad2, Plus, Users } from "lucide-react";

import { AppShell } from "@/components/noor/AppShell";
import { AccessDenied } from "@/components/noor/AccessDenied";
import { buttonStyles } from "@/components/noor/button-styles";
import { Card, NoticeBanner, PageHeader } from "@/components/noor/ui-bits";
import { nextAdminSection, type AdminSectionKey } from "@/lib/admin-tabs";
import { adminAccessQueryOptions } from "@/lib/dashboard-queries";
import { adminData } from "@/lib/placeholder-data";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin")({
  loader: ({ context }) => context.queryClient.ensureQueryData(adminAccessQueryOptions),
  head: () => ({ meta: pageMeta("لوحة الإدارة", "لوحة الإدارة المحمية في منصة نور: إدارة الدروس والأسئلة والأنشطة والمستخدمين.") }),
  component: AdminDashboard,
});

const sections = [
  { key: "lessons", label: "الدروس", icon: BookOpen, detail: "الوحدة", add: "إضافة درس" },
  { key: "questions", label: "الأسئلة", icon: CircleHelp, detail: "النوع", add: "إضافة سؤال" },
  { key: "activities", label: "الأنشطة", icon: Gamepad2, detail: "النوع", add: "إضافة نشاط" },
  { key: "users", label: "المستخدمون", icon: Users, detail: "الدور", add: "إضافة مستخدم" },
] as const;

type SectionKey = AdminSectionKey;

function handleTabsKeyDown(event: KeyboardEvent<HTMLDivElement>, active: SectionKey, onSelect: (key: SectionKey) => void) {
  const key = nextAdminSection(active, event.key);
  if (!key) return;
  event.preventDefault();
  onSelect(key);
  event.currentTarget.querySelector<HTMLElement>(`#tab-${key}`)?.focus();
}

function AdminDashboard() {
  const { data: access } = useSuspenseQuery(adminAccessQueryOptions);
  const [active, setActive] = useState<SectionKey>("lessons");
  if (!access.allowed) return <AppShell><AccessDenied /></AppShell>;
  const section = sections.find((s) => s.key === active) ?? sections[0];
  const rows = adminData[active];

  return (
    <AppShell>
      <PageHeader title="لوحة الإدارة" subtitle="إدارة محتوى المنصة ومستخدميها." />
      <NoticeBanner title="الإدارة محمية وعمليات التحرير غير مفعّلة بعد">الوصول متاح للمدير فقط، والجداول ما زالت تعرض بيانات تجريبية.</NoticeBanner>

      <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4" role="tablist" aria-label="أقسام الإدارة" onKeyDown={(event) => handleTabsKeyDown(event, active, setActive)}>
        {sections.map(({ key, label, icon: Icon }) => (
          <button key={key} type="button" role="tab" id={`tab-${key}`} aria-selected={active === key} aria-controls="admin-panel" tabIndex={active === key ? 0 : -1} onClick={() => setActive(key)} className={cn("flex min-h-16 items-center justify-center gap-2 rounded-2xl border-2 font-display text-lg font-bold transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring", active === key ? "border-primary bg-gradient-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-secondary")}>
            <Icon className="size-6" aria-hidden="true" />{label}
          </button>
        ))}
      </div>

      <Card className="mt-6">
        <div id="admin-panel" role="tabpanel" aria-labelledby={`tab-${active}`}>
          <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <h2 className="min-w-0 truncate text-2xl font-extrabold text-foreground">إدارة {section.label}</h2>
            <button type="button" disabled className={buttonStyles({ size: "sm" })}><Plus aria-hidden="true" />{section.add}</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[28rem]">
              <thead><tr className="border-b border-border text-muted-foreground"><th scope="col" className="py-2 text-start font-bold">الاسم</th><th scope="col" className="py-2 text-start font-bold">{section.detail}</th><th scope="col" className="py-2 text-start font-bold">الحالة</th><th scope="col" className="py-2 text-start font-bold">إجراءات</th></tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-border last:border-0">
                    <td className="py-3 font-bold text-foreground">{row.name}</td><td className="py-3 text-foreground">{row.detail}</td>
                    <td className="py-3"><span className="rounded-full bg-accent px-3 py-1 text-sm font-bold text-accent-foreground">{row.state}</span></td>
                    <td className="py-3"><button type="button" disabled className={buttonStyles({ variant: "soft", size: "sm" })}>تعديل</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Card>
    </AppShell>
  );
}
