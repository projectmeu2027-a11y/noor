import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Send, Sparkles, Volume2 } from "lucide-react";

import { AppShell } from "@/components/noor/AppShell";
import { buttonStyles } from "@/components/noor/button-styles";
import { Mascot } from "@/components/noor/Mascot";
import { Card, NoticeBanner, PageHeader } from "@/components/noor/ui-bits";
import { speakArabic, stopSpeaking } from "@/lib/audio";
import { generateNoorReply, type AssistantActionLink } from "@/lib/noor-assistant-engine";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/assistant")({
  head: () => ({
    meta: pageMeta(
      "المساعدة نور",
      "مساعدة تعليمية مجانية تشرح الحروف والحركات وتحليل الكلمات وفهرس الوحدات.",
    ),
  }),
  component: AssistantPage,
});

interface ChatMessage {
  id: string;
  from: "noor" | "child";
  text: string;
  speakText?: string | undefined;
  action?: AssistantActionLink | undefined;
}

const QUICK_PROMPTS = [
  "أخبرني عن حرف الباء",
  "حلّل كلمة تُفَّاحَة",
  "ما الفرق بين ص وض؟",
  "اعرض وحدات الكتاب الخمس",
] as const;

function AssistantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      from: "noor",
      text: "مرحبًا يا صديقي! أنا نور. اسألني عن أي حرف عربي (مثل: حرف الشين)، أو اطلب مني تحليل كلمة إلى مقاطع، أو التعرّف على وحدات الكتاب الخمس!",
      speakText: "مرحبًا يا صديقي! أنا نور. اسألني عن أي حرف عربي أو اطلب مني تحليل كلمة.",
    },
  ]);
  const [input, setInput] = useState("");

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  function submitQuery(rawQuery: string) {
    const trimmed = rawQuery.trim();
    if (!trimmed) return;
    const reply = generateNoorReply(trimmed);
    const childMsg: ChatMessage = {
      id: `c-${Date.now()}`,
      from: "child",
      text: trimmed,
    };
    const noorMsg: ChatMessage = {
      id: `n-${Date.now() + 1}`,
      from: "noor",
      text: reply.text,
      speakText: reply.speakText,
      action: reply.action,
    };
    setMessages((prev) => [...prev, childMsg, noorMsg]);
    setInput("");
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submitQuery(input);
  }

  return (
    <AppShell>
      <PageHeader
        title="المساعدة نور"
        subtitle="اسأل نور عن الحروف والأصوات والمقاطع الصوتية وفهرس الوحدات."
        badge={false}
        aside={<Mascot priority float className="w-24 sm:w-32" />}
      />

      <NoticeBanner title="شفافية أكاديمية: مساعد قواعد محلي (ليس ذكاءً اصطناعيًا توليديًا)">
        تعمل المساعدة نور حاليًا عبر محرك قواعد ثابتة ومحتوى محلي فقط (Rule-Based Engine) دون أي
        اتصال بخدمات ذكاء اصطناعي خارجية أو مدفوعة، ولا تنسب نصوصًا غير موثّقة للكتاب المدرسي.
      </NoticeBanner>

      <Card className="mt-6">
        <h2 className="text-lg font-extrabold text-foreground">
          مقارنة سريعة للمراجعة الأكاديمية (مساعد القواعد مقابل نموذج ذكاء اصطناعي فعلي)
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-secondary/40 p-4 text-sm">
            <p className="font-display font-bold text-primary">الحالي: مساعد قواعد محلي (مجاني)</p>
            <ul className="mt-2 space-y-1 text-foreground">
              <li>• التكلفة: صفر (يعمل داخل المتصفح بالكامل).</li>
              <li>• الخصوصية: لا تُرسل بيانات الطفل إلى أي خادم خارجي.</li>
              <li>• الحدود: يجيب فقط ضمن قواعد الحروف والمقاطع وفهرس الوحدات.</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-border bg-accent/60 p-4 text-sm">
            <p className="font-display font-bold text-accent-foreground">
              خيار مستقبلي: نموذج ذكاء اصطناعي (LLM)
            </p>
            <ul className="mt-2 space-y-1 text-foreground">
              <li>• التكلفة: يستهلك أرصدة API مدفوعة حسب الاستخدام.</li>
              <li>• الخصوصية: يتطلب فلترة صارمة لعدم إرسال بيانات شخصية للطفل.</li>
              <li>• الحالة: غير مفعّل بانتظار موافقة صريحة على التكلفة ومزوّد الخدمة.</li>
            </ul>
          </div>
        </div>
      </Card>

      <Card className="mt-8">
        <div className="mb-5">
          <p className="mb-2 flex items-center gap-2 text-sm font-bold text-primary">
            <Sparkles className="size-4" aria-hidden="true" />
            جرّب سؤالًا سريعًا:
          </p>
          <div className="flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => submitQuery(prompt)}
                className={buttonStyles({ variant: "soft", size: "sm" })}
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        <ul className="max-h-[30rem] space-y-4 overflow-y-auto rounded-3xl bg-secondary/35 p-4">
          {messages.map((message) => (
            <li
              key={message.id}
              className={cn("flex items-end gap-3", message.from === "child" && "flex-row-reverse")}
            >
              {message.from === "noor" && <Mascot className="w-11 shrink-0 drop-shadow-none" />}
              <div
                className={cn(
                  "max-w-[85%] space-y-3 rounded-3xl px-5 py-3.5 text-base whitespace-pre-line sm:text-lg",
                  message.from === "noor"
                    ? "rounded-ee-md bg-card text-foreground shadow-soft"
                    : "rounded-es-md bg-gradient-primary text-primary-foreground",
                )}
              >
                <p>{message.text}</p>
                {message.from === "noor" && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {message.speakText && (
                      <button
                        type="button"
                        onClick={() => void speakArabic(message.speakText!)}
                        className={buttonStyles({ variant: "outline", size: "sm" })}
                      >
                        <Volume2 aria-hidden="true" />
                        استمع
                      </button>
                    )}
                    {message.action && (
                      <Link
                        to={message.action.to}
                        {...(message.action.search ? { search: message.action.search } : {})}
                        className={buttonStyles({ variant: "gold", size: "sm" })}
                      >
                        {message.action.label}
                        <ArrowLeft aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>

        <form className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] gap-3" onSubmit={handleSubmit}>
          <label className="sr-only" htmlFor="assistant-input">
            اكتب سؤالك لنور
          </label>
          <input
            id="assistant-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="اسأل عن حرف أو اكتب: حلّل كلمة قَمَر…"
            className="min-h-14 rounded-full border-2 border-input bg-card px-5 text-lg text-foreground placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            aria-label="إرسال"
            className={buttonStyles({ size: "lg" })}
          >
            <Send className="rtl:-scale-x-100" aria-hidden="true" />
          </button>
        </form>
      </Card>
    </AppShell>
  );
}
