import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, Sparkles, Volume2 } from "lucide-react";

import noorCelebrate from "@/assets/images/noor_owl_celebrate_1797086124875.jpg";
import noorReading from "@/assets/images/noor_owl_reading_1797086127172.jpg";
import noorThinking from "@/assets/images/noor_owl_thinking_1797086128521.jpg";
import noorWelcome from "@/assets/images/noor_owl_welcome_1797086124720.jpg";
import { buttonStyles } from "@/components/noor/button-styles";
import { Mascot } from "@/components/noor/Mascot";
import { Card, NoticeBanner } from "@/components/noor/ui-bits";
import { speakArabic, stopSpeaking } from "@/lib/audio";
import { cn } from "@/lib/utils";

type ExpressionId = "welcome" | "celebrate" | "thinking" | "reading";
type MotionId = "float" | "bounce" | "nod" | "wave";

const EXPRESSIONS: ReadonlyArray<{
  id: ExpressionId;
  label: string;
  image: string;
  speech: string;
  alt: string;
}> = [
  {
    id: "welcome",
    label: "ترحيب",
    image: noorWelcome,
    speech: "أهلًا يا صديقي! أنا نور، هيا نتعلم الحروف العربية معًا!",
    alt: "تصميم نور المقترح: البومة نور ترحب بالطفل",
  },
  {
    id: "celebrate",
    label: "احتفال وتشجيع",
    image: noorCelebrate,
    speech: "أحسنت يا بطل! إجابتك رائعة ومميزة!",
    alt: "تصميم نور المقترح: البومة نور تحتفل بنجاح الطفل",
  },
  {
    id: "thinking",
    label: "تفكير واستكشاف",
    image: noorThinking,
    speech: "هممم، ما الحرف الذي نبدأ به هذه الكلمة الجميلة؟",
    alt: "تصميم نور المقترح: البومة نور تفكر مع الطفل",
  },
  {
    id: "reading",
    label: "قراءة وتعلّم",
    image: noorReading,
    speech: "لنفتح الكتاب ونقرأ المقاطع الصوتية بهدوء ووضوح.",
    alt: "تصميم نور المقترح: البومة نور تقرأ كتابًا",
  },
];

const MOTIONS: ReadonlyArray<{ id: MotionId; label: string; className: string }> = [
  { id: "float", label: "طفو هادئ", className: "animate-float" },
  { id: "bounce", label: "قفزة فرح", className: "animate-noor-bounce" },
  { id: "nod", label: "إيماءة لطيفة", className: "animate-noor-nod" },
  { id: "wave", label: "تلويح ترحيبي", className: "animate-noor-wave" },
];

export function NoorMascotPreview() {
  const [expressionId, setExpressionId] = useState<ExpressionId>("welcome");
  const [motionId, setMotionId] = useState<MotionId>("float");
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const currentExpression = EXPRESSIONS.find((e) => e.id === expressionId) ?? EXPRESSIONS[0]!;
  const currentMotion = MOTIONS.find((m) => m.id === motionId) ?? MOTIONS[0]!;

  function handleSpeak() {
    void speakArabic(currentExpression.speech, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
    });
  }

  return (
    <div className="space-y-8">
      <NoticeBanner title="معاينة قبل الاستبدال">
        الشخصية الحالية ما زالت مفعّلة في جميع صفحات المنصة ولم تُستبدل بعد. جرّب التعبيرات والحركات
        هنا، ولن نعتمد التصميم الجديد إلا بعد موافقتك الصريحة.
      </NoticeBanner>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col items-center justify-between gap-5 text-center">
          <div>
            <p className="font-display text-sm font-bold text-muted-foreground">المفعّلة حاليًا</p>
            <h2 className="mt-1 text-2xl font-extrabold text-foreground">شخصية نور الحالية</h2>
          </div>

          <div className="flex min-h-64 w-full items-center justify-center rounded-3xl bg-secondary/60 p-6">
            <Mascot priority float className="w-40 sm:w-48" />
          </div>

          <p className="text-sm text-muted-foreground">
            تظهر حاليًا من ملف الأيقونة الأساسي وتُستخدم في الترويسة وصفحات الدروس والرحلة.
          </p>
        </Card>

        <Card className="flex flex-col justify-between gap-5 border-2 border-primary/30">
          <div className="text-center">
            <p className="font-display text-sm font-bold text-primary">التصميم المقترح للمعاينة</p>
            <h2 className="mt-1 text-2xl font-extrabold text-foreground">
              نور المطوّرة بتعبيرات وحركات
            </h2>
          </div>

          <div className="flex flex-col items-center justify-center gap-4 rounded-3xl bg-gradient-hero p-6">
            <div className="relative flex size-52 items-center justify-center overflow-hidden rounded-full border-4 border-card bg-card shadow-soft sm:size-60">
              <img
                src={currentExpression.image}
                alt={currentExpression.alt}
                className={cn("size-full object-cover", currentMotion.className)}
              />
            </div>

            <div className="rounded-3xl bg-card px-5 py-3 text-center shadow-soft">
              <p className="font-display text-base font-bold text-foreground">
                «{currentExpression.speech}»
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <p className="mb-2 text-sm font-bold text-foreground">اختر التعبير:</p>
              <div className="flex flex-wrap gap-2">
                {EXPRESSIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={expressionId === item.id}
                    onClick={() => setExpressionId(item.id)}
                    className={buttonStyles({
                      variant: expressionId === item.id ? "primary" : "soft",
                      size: "sm",
                    })}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-bold text-foreground">اختر الحركة:</p>
              <div className="flex flex-wrap gap-2">
                {MOTIONS.map((motion) => (
                  <button
                    key={motion.id}
                    type="button"
                    aria-pressed={motionId === motion.id}
                    onClick={() => setMotionId(motion.id)}
                    className={buttonStyles({
                      variant: motionId === motion.id ? "gold" : "outline",
                      size: "sm",
                    })}
                  >
                    {motion.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={handleSpeak}
                className={buttonStyles({ variant: "primary", size: "md" })}
              >
                <Volume2 aria-hidden="true" />
                {speaking ? "نور تتحدث الآن…" : "استمع لتحية نور"}
              </button>
              <Link to="/letters" className={buttonStyles({ variant: "outline", size: "md" })}>
                <BookOpen aria-hidden="true" />
                جرّب محرك الحروف
                <ArrowLeft aria-hidden="true" />
              </Link>
            </div>
          </div>
        </Card>
      </div>

      <section aria-labelledby="noor-gallery-title">
        <h2
          id="noor-gallery-title"
          className="mb-4 flex items-center gap-2 text-2xl font-extrabold text-foreground"
        >
          <Sparkles className="size-6 text-primary" aria-hidden="true" />
          جميع تعبيرات نور المقترحة
        </h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {EXPRESSIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setExpressionId(item.id)}
              className={cn(
                "rounded-3xl border-2 bg-card p-4 text-center shadow-soft transition-transform hover:-translate-y-1",
                expressionId === item.id ? "border-primary" : "border-border",
              )}
            >
              <div className="mx-auto aspect-square w-full max-w-44 overflow-hidden rounded-2xl bg-secondary">
                <img src={item.image} alt={item.alt} className="size-full object-cover" />
              </div>
              <p className="mt-3 font-display text-lg font-extrabold text-foreground">
                {item.label}
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
