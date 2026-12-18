import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  BookOpen,
  ChartNoAxesColumn,
  Eye,
  Gamepad2,
  Map,
  Sparkles,
  Star,
  UserRound,
} from "lucide-react";

import heroWorldArt from "@/assets/images/noor_hero_world_1797086128174.jpg";
import { AppShell } from "@/components/noor/AppShell";
import { buttonStyles } from "@/components/noor/button-styles";
import { Mascot } from "@/components/noor/Mascot";
import { Card } from "@/components/noor/ui-bits";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: pageMeta(
      "القراءة العربية الذكية",
      "تعلّم القراءة العربية مع البومة نور: حروف تفاعلية، ٨ ألعاب، ودروس للصف الأول في الأردن.",
    ),
  }),
  component: Index,
});

const features = [
  {
    icon: BookOpen,
    title: "محرك الحروف الـ ٢٨",
    text: "أشكال الحروف والحركات والمدود والمقاطع، مع لوحة كتابة تفاعلية وتسجيل صوتي محلي.",
    to: "/letters" as const,
    cta: "افتح محرك الحروف",
  },
  {
    icon: Gamepad2,
    title: "٨ ألعاب تعليمية",
    text: "مطابقة الصور، الاستماع، سحب الحروف، الحرف الناقص، تركيب المقاطع، وفهم المقروء.",
    to: "/games" as const,
    cta: "العب الآن",
  },
  {
    icon: Map,
    title: "فهرس الوحدات الخمس",
    text: "تنظيم كامل لوحدات كتاب «العربية لغتي» بانتظار رفع الملف الأصلي ومراجعته.",
    to: "/lessons" as const,
    cta: "استعرض الوحدات",
  },
  {
    icon: Sparkles,
    title: "المساعدة نور (قواعد محلية)",
    text: "مساعدة تعليمية مجانية محلية تشرح الحروف وتحلل الكلمات إلى مقاطع دون إرسال بيانات.",
    to: "/assistant" as const,
    cta: "تحدّث مع نور",
  },
  {
    icon: Star,
    title: "رحلة التعلّم والنجوم",
    text: "مسار متدرج واضح يتابع فيه الطفل خطواته واختباراته الرسمية بمتعة.",
    to: "/journey" as const,
    cta: "شاهد الرحلة",
  },
  {
    icon: ChartNoAxesColumn,
    title: "متابعة الأهل",
    text: "لوحة لولي الأمر تعرض تقدّم كل وحدة وأفضل نتيجة اختبار محفوظة في Supabase.",
    to: "/parent" as const,
    cta: "لوحة ولي الأمر",
  },
];

const steps = [
  { title: "تعرّف على الحرف", text: "استمع لصوت الحرف وشاهد أشكاله الأربعة وحركاته ومقاطعه." },
  { title: "العب وتدرّب", text: "اختر من بين ٨ ألعاب تفاعلية تربط الصوت بالصورة والكلمة." },
  { title: "اقرأ وافهم", text: "ركّب المقاطع واقرأ الجمل البسيطة وأجب عن أسئلة الفهم." },
];

function Index() {
  return (
    <AppShell wide>
      <section className="bg-gradient-hero">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 sm:px-6 md:grid-cols-2 md:py-16">
          <div className="animate-rise text-center md:text-start">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-card px-4 py-2 font-display font-bold text-primary shadow-soft">
              <Sparkles className="size-5" aria-hidden="true" />
              للصف الأول في الأردن
            </p>
            <h1 className="text-4xl font-black leading-tight text-foreground sm:text-5xl lg:text-6xl">
              أهلًا بك في <span className="text-primary">نور</span>
              <br />
              هيّا نتعلّم القراءة معًا!
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-xl text-muted-foreground md:mx-0">
              عالم تعليمي مبهج لتعليم الحروف العربية والمقاطع والقراءة بالصوت والرسومات التفاعلية.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3 md:justify-start">
              <Link to="/letters" className={buttonStyles({ size: "lg" })}>
                تعلّم الحروف
                <ArrowLeft aria-hidden="true" />
              </Link>
              <Link to="/games" className={buttonStyles({ variant: "soft", size: "lg" })}>
                <Gamepad2 aria-hidden="true" />
                الألعاب الثماني
              </Link>
              <Link
                to="/login"
                search={{ role: "parent" }}
                className={buttonStyles({ variant: "gold", size: "lg" })}
              >
                <UserRound aria-hidden="true" />
                دخول ولي الأمر
              </Link>
            </div>
          </div>

          <div className="relative mx-auto flex w-full max-w-md flex-col items-center justify-center gap-4">
            <div className="relative flex items-center justify-center">
              <div
                className="absolute inset-6 rounded-full bg-card/70 shadow-soft"
                aria-hidden="true"
              />
              <Mascot priority float className="relative w-64 border-4 border-card sm:w-80" />
            </div>
            <Link
              to="/noor-preview"
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 font-display text-sm font-bold text-primary shadow-soft hover:bg-secondary"
            >
              <Eye className="size-4" aria-hidden="true" />
              شاهد جميع تعبيرات نور الـ ١٦ ومختبر الصوت
            </Link>
          </div>
        </div>
      </section>

      {/* Visual Storybook World + Noor Preview Comparison Banner */}
      <section
        className="mx-auto max-w-6xl px-4 pt-12 sm:px-6"
        aria-labelledby="world-preview-title"
      >
        <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <Card className="overflow-hidden p-0">
            <div className="grid items-center sm:grid-cols-2">
              <div className="h-56 w-full sm:h-72">
                <img
                  src={heroWorldArt}
                  alt="عالم نور التعليمي المبهج لتعلم القراءة العربية"
                  className="size-full object-cover"
                />
              </div>
              <div className="p-6">
                <h2 id="world-preview-title" className="text-2xl font-extrabold text-foreground">
                  عالم نور للقراءة واللعب
                </h2>
                <p className="mt-2 text-muted-foreground">
                  استوديو متكامل للحروف الثمانية والعشرين بأشكالها وحركاتها، مع نطق عربي ورسومات
                  أصلية لكل حرف.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Link to="/child" className={buttonStyles({ size: "sm" })}>
                    ابدأ التعلّم
                    <ArrowLeft aria-hidden="true" />
                  </Link>
                  <Link to="/letters" className={buttonStyles({ variant: "outline", size: "sm" })}>
                    استوديو الحروف
                  </Link>
                </div>
              </div>
            </div>
          </Card>

          <Card className="flex flex-col justify-between gap-4 border-2 border-primary/25 bg-gradient-hero">
            <div className="flex items-center gap-4">
              <div className="flex shrink-0 items-center gap-2">
                <Mascot state="reading" className="size-16 border-2 border-card" />
                <Mascot state="celebrate" className="size-20 border-2 border-card" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-xs font-bold text-primary">
                  الشخصية الرسمية الموحّدة
                </p>
                <h3 className="text-xl font-extrabold text-foreground">استوديو نور والصوت</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  جرّب الحالات الـ ١٦ وأصوات الرياكشن والصوت النسائي العربي الطبيعي.
                </p>
              </div>
            </div>
            <Link to="/noor-preview" className={buttonStyles({ variant: "gold", size: "md" })}>
              <Eye aria-hidden="true" />
              افتح استوديو نور والصوت
            </Link>
          </Card>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6" aria-labelledby="features-title">
        <h2
          id="features-title"
          className="text-center text-3xl font-extrabold text-foreground sm:text-4xl"
        >
          ماذا يجد طفلك في نور؟
        </h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, text, to, cta }) => (
            <Card
              key={title}
              className="flex flex-col justify-between gap-4 transition-transform duration-200 hover:-translate-y-1"
            >
              <div>
                <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-secondary text-primary">
                  <Icon className="size-7" aria-hidden="true" />
                </div>
                <h3 className="text-xl font-bold text-foreground">{title}</h3>
                <p className="mt-2 text-muted-foreground">{text}</p>
              </div>
              <Link
                to={to}
                className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-primary hover:underline"
              >
                {cta}
                <ArrowLeft className="size-4" aria-hidden="true" />
              </Link>
            </Card>
          ))}
        </div>
      </section>

      <section className="bg-secondary/50 py-14" aria-labelledby="how-title">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2
            id="how-title"
            className="text-center text-3xl font-extrabold text-foreground sm:text-4xl"
          >
            كيف تعمل المنصة؟
          </h2>
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map((step, i) => (
              <li key={step.title} className="rounded-3xl bg-card p-6 text-center shadow-soft">
                <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-gradient-gold font-display text-2xl font-black text-gold-foreground">
                  {["١", "٢", "٣"][i]}
                </span>
                <h3 className="text-xl font-bold text-foreground">{step.title}</h3>
                <p className="mt-2 text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Link to="/journey" className={buttonStyles({ size: "lg" })}>
              شاهد رحلة التعلّم
              <ArrowLeft aria-hidden="true" />
            </Link>
            <Link to="/letters" className={buttonStyles({ variant: "outline", size: "lg" })}>
              ابدأ بتعلّم الحروف
            </Link>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
