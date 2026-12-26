import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  BookOpen,
  ChartNoAxesColumn,
  Gamepad2,
  Map,
  Sparkles,
  Star,
  UserRound,
  Volume2,
} from "lucide-react";

import heroWorldArt from "@/assets/images/noor_hero_world_1797086128174.jpg";
import { AppShell } from "@/components/noor/AppShell";
import { AudioControlsBar } from "@/components/noor/AudioControlsBar";
import { buttonStyles } from "@/components/noor/button-styles";
import { Mascot } from "@/components/noor/Mascot";
import { Card } from "@/components/noor/ui-bits";
import { NOOR_UNIT1_WELCOME_AUDIO_URL, NOOR_UNIT1_WELCOME_TEXT, stopAudio } from "@/lib/audio";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: pageMeta(
      "القراءة العربية الذكية — الوحدة الأولى أسرتي",
      "تعلّم القراءة العربية مع نور (2D) في الوحدة الأولى «أسرتي» للصف الأول الأساسي في الأردن.",
    ),
  }),
  component: Index,
});

const features = [
  {
    icon: BookOpen,
    title: "حروف الوحدة الأولى (٥ حروف)",
    text: "المد بالألف (ا/ى)، الواو (و)، الياء (ي)، الباء (ب)، والميم (م) مع الحركات والسكون ولوحة كتابة تفاعلية.",
    to: "/letters" as const,
    cta: "افتح استوديو الحروف",
  },
  {
    icon: Gamepad2,
    title: "٨ ألعاب تعليمية لأسرتي",
    text: "مطابقة الصور، ترتيب الكلمات، الحرف الناقص، تركيب المقاطع، وفهم المقروء ضمن حروف الوحدة الأولى.",
    to: "/games" as const,
    cta: "العب الآن",
  },
  {
    icon: Map,
    title: "دروس الوحدة الأولى «أسرتي»",
    text: "تنظيم عناصر الوحدة الأولى الـ ٩ وفق فهرس كتاب «العربية لغتي – الصف الأول – الفصل الأول».",
    to: "/lessons" as const,
    cta: "استعرض الدروس",
  },
  {
    icon: Sparkles,
    title: "المساعدة نور (قواعد محلية)",
    text: "مساعدة تعليمية مجانية محلية مخصّصة لحروف الوحدة الأولى وتحليل الكلمات دون إرسال بيانات.",
    to: "/assistant" as const,
    cta: "تحدّث مع نور",
  },
  {
    icon: Star,
    title: "رحلة التعلّم والنجوم",
    text: "مسار متدرج للوحدة الأولى يتابع فيه الطفل خطواته واختباراته الرسمية بمتعة.",
    to: "/journey" as const,
    cta: "شاهد الرحلة",
  },
  {
    icon: ChartNoAxesColumn,
    title: "متابعة الأهل",
    text: "لوحة لولي الأمر تعرض تقدّم الطفل وأفضل نتيجة اختبار محفوظة في Supabase.",
    to: "/parent" as const,
    cta: "لوحة ولي الأمر",
  },
];

const steps = [
  {
    title: "استمع إلى نور",
    text: "ابدأ برسالة الترحيب الصوتية المسجّلة (MP3) للوحدة الأولى «أسرتي».",
  },
  {
    title: "تدرّب على الحروف والألعاب",
    text: "تعلّم حروف الوحدة الأولى (ا، و، ي، ب، م) والعب ألعابها التفاعلية.",
  },
  {
    title: "اختبر نفسك",
    text: "أجب عن الاختبارات الرسمية لتحصل على نجوم التقدّم وتتابع رحلتك.",
  },
];

function Index() {
  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, []);

  return (
    <AppShell wide>
      <section className="bg-gradient-hero">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 sm:px-6 md:grid-cols-2 md:py-16">
          <div className="animate-rise text-center md:text-start">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-card px-4 py-2 font-display font-bold text-primary shadow-soft">
              <Sparkles className="size-5" aria-hidden="true" />
              الصف الأول الأساسي · الوحدة الأولى: أسرتي
            </p>
            <h1 className="text-4xl font-black leading-tight text-foreground sm:text-5xl lg:text-6xl">
              أهلًا بك في <span className="text-primary">نور</span>
              <br />
              هيّا نتعلّم عن <span className="text-primary">أسرتنا</span>!
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-xl text-muted-foreground md:mx-0">
              النسخة النهائية المخصّصة للوحدة الأولى «أسرتي» من منهاج الصف الأول، بشخصية نور الرسمية
              ثنائية الأبعاد وصوت الترحيب المسجّل.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3 md:justify-start">
              <Link to="/letters" className={buttonStyles({ size: "lg" })}>
                تعلّم حروف أسرتي
                <ArrowLeft aria-hidden="true" />
              </Link>
              <Link to="/games" className={buttonStyles({ variant: "soft", size: "lg" })}>
                <Gamepad2 aria-hidden="true" />
                الألعاب التفاعلية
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

          <div className="relative mx-auto flex w-full max-w-md flex-col items-center justify-center">
            <div className="relative flex items-center justify-center">
              <div
                className="absolute inset-6 rounded-full bg-card/70 shadow-soft"
                aria-hidden="true"
              />
              <Mascot priority float className="relative w-64 border-4 border-card sm:w-80" />
            </div>
          </div>
        </div>
      </section>

      {/* Unit 1 Welcome Audio Card (real MP3) + World Card */}
      <section className="mx-auto max-w-6xl px-4 pt-12 sm:px-6" aria-labelledby="unit1-audio-title">
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <Card className="overflow-hidden p-0">
            <div className="grid items-center sm:grid-cols-2">
              <div className="h-56 w-full sm:h-72">
                <img
                  src={heroWorldArt}
                  alt="عالم نور التعليمي للوحدة الأولى أسرتي"
                  className="size-full object-cover"
                />
              </div>
              <div className="p-6">
                <h2 className="text-2xl font-extrabold text-foreground">الوحدة الأولى: أسرتي</h2>
                <p className="mt-2 text-muted-foreground">
                  مخصّصة لطلبة الصف الأول وتشمل الاستماع والتحدث، وحروف المد (ا/ى، و، ي)، والحركات
                  والسكون، وحرفَي الباء والميم.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Link to="/lessons" className={buttonStyles({ size: "sm" })}>
                    دروس الوحدة الأولى
                    <ArrowLeft aria-hidden="true" />
                  </Link>
                  <Link to="/child" className={buttonStyles({ variant: "outline", size: "sm" })}>
                    لوحة الطفل
                  </Link>
                </div>
              </div>
            </div>
          </Card>

          <Card className="flex flex-col justify-between gap-4 border-2 border-primary/25 bg-gradient-hero">
            <div>
              <p className="flex items-center gap-2 font-display text-sm font-bold text-primary">
                <Volume2 className="size-5" aria-hidden="true" />
                التسجيل الصوتي المعتمد (MP3)
              </p>
              <h2 id="unit1-audio-title" className="mt-1 text-xl font-extrabold text-foreground">
                رسالة نور الترحيبية للوحدة الأولى
              </h2>
              <p className="mt-3 rounded-2xl bg-card/85 p-3 text-base font-medium leading-relaxed text-foreground shadow-soft">
                «{NOOR_UNIT1_WELCOME_TEXT}»
              </p>
            </div>
            <AudioControlsBar
              audioUrl={NOOR_UNIT1_WELCOME_AUDIO_URL}
              playLabel="استمع لرسالة الترحيب"
            />
          </Card>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6" aria-labelledby="features-title">
        <h2
          id="features-title"
          className="text-center text-3xl font-extrabold text-foreground sm:text-4xl"
        >
          ماذا يجد طفلك في وحدة «أسرتي»؟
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
              ابدأ بحروف الوحدة الأولى
            </Link>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
