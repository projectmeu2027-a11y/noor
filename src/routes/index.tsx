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
} from "lucide-react";

import { AppShell } from "@/components/noor/AppShell";
import { buttonStyles } from "@/components/noor/button-styles";
import { Mascot } from "@/components/noor/Mascot";
import { Card } from "@/components/noor/ui-bits";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: pageMeta(
      "القراءة العربية الذكية",
      "تعلّم القراءة العربية مع البومة نور: دروس وألعاب واختبارات لطلبة الصف الأول في الأردن.",
    ),
  }),
  component: Index,
});

const features = [
  { icon: BookOpen, title: "دروس تفاعلية", text: "دروس مبنية على كتاب اللغة العربية للصف الأول، خطوة بخطوة." },
  { icon: Gamepad2, title: "ألعاب تعليمية", text: "ألعاب ممتعة تساعد الطفل على التدرّب على ما تعلّمه." },
  { icon: Map, title: "رحلة تعلّم", text: "مسار واضح يرى فيه الطفل أين وصل وما الخطوة التالية." },
  { icon: Star, title: "نجوم وإنجازات", text: "يجمع الطفل النجوم مع كل درس ينهيه ليبقى متحمّسًا." },
  { icon: ChartNoAxesColumn, title: "متابعة الأهل", text: "لوحة لولي الأمر تعرض تقدّم الطفل ونتائج الاختبارات." },
  { icon: Sparkles, title: "المساعدة نور", text: "مساعدة ذكية ترافق الطفل في تعلّمه — تُضاف لاحقًا." },
];

const steps = [
  { title: "اختر الدرس", text: "يبدأ الطفل من رحلة التعلّم ويختار الدرس التالي." },
  { title: "تعلّم والعب", text: "يستمع ويقرأ ثم يتدرّب بالألعاب التعليمية." },
  { title: "اجمع النجوم", text: "يحلّ اختبارًا قصيرًا ويجمع النجوم والإنجازات." },
];

function Index() {
  return (
    <AppShell wide>
      <section className="bg-gradient-hero">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 sm:px-6 md:grid-cols-2 md:py-20">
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
              منصة تفاعلية لتعليم القراءة العربية، ترافق فيها البومة نور طفلك درسًا بعد درس.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-4 md:justify-start">
              <Link to="/child" className={buttonStyles({ size: "lg" })}>
                ابدأ التعلّم
                <ArrowLeft aria-hidden="true" />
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
          <div className="relative mx-auto flex w-full max-w-md items-center justify-center">
            <div className="absolute inset-6 rounded-full bg-card/70 shadow-soft" aria-hidden="true" />
            <Mascot priority float className="relative w-72 sm:w-96" />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6" aria-labelledby="features-title">
        <h2 id="features-title" className="text-center text-3xl font-extrabold text-foreground sm:text-4xl">
          ماذا يجد طفلك في نور؟
        </h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => (
            <Card key={title} className="transition-transform duration-200 hover:-translate-y-1">
              <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-secondary text-primary">
                <Icon className="size-7" aria-hidden="true" />
              </div>
              <h3 className="text-xl font-bold text-foreground">{title}</h3>
              <p className="mt-2 text-muted-foreground">{text}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="bg-secondary/50 py-14" aria-labelledby="how-title">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 id="how-title" className="text-center text-3xl font-extrabold text-foreground sm:text-4xl">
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
          <div className="mt-10 flex justify-center">
            <Link to="/journey" className={buttonStyles({ size: "lg" })}>
              شاهد رحلة التعلّم
              <ArrowLeft aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
