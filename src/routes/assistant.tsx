import { createFileRoute } from "@tanstack/react-router";
import { Send } from "lucide-react";

import { AppShell } from "@/components/noor/AppShell";
import { buttonStyles } from "@/components/noor/button-styles";
import { Mascot } from "@/components/noor/Mascot";
import { Card, NoticeBanner, PageHeader, PlaceholderBadge } from "@/components/noor/ui-bits";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/assistant")({
  head: () => ({ meta: pageMeta("المساعدة نور", "واجهة المساعدة نور التي ستُضاف لاحقًا إلى منصة نور.") }),
  component: AssistantPage,
});

const sampleMessages = [
  { from: "noor", text: "رسالة تجريبية من نور تظهر هنا." },
  { from: "child", text: "رسالة تجريبية من الطفل تظهر هنا." },
  { from: "noor", text: "ردّ تجريبي آخر من نور يظهر هنا." },
] as const;

function AssistantPage() {
  return (
    <AppShell>
      <PageHeader
        title="المساعدة نور"
        subtitle="مكان يتحدّث فيه الطفل مع نور ويسألها عمّا يتعلّمه."
        badge={false}
        aside={<Mascot priority float className="w-24 sm:w-32" />}
      />
      <NoticeBanner title="المساعدة الذكية غير مفعّلة بعد">
        هذه الصفحة تعرض شكل المحادثة فقط. الرسائل أدناه أمثلة ثابتة وليست ردودًا حقيقية.
      </NoticeBanner>

      <Card className="mt-8">
        <PlaceholderBadge className="mb-4">مثال توضيحي لشكل المحادثة</PlaceholderBadge>
        <ul className="space-y-4">
          {sampleMessages.map((message, i) => (
            <li
              key={i}
              className={cn("flex items-end gap-3", message.from === "child" && "flex-row-reverse")}
            >
              {message.from === "noor" && <Mascot className="w-12 shrink-0 drop-shadow-none" />}
              <p
                className={cn(
                  "max-w-[80%] rounded-3xl px-5 py-3 text-lg",
                  message.from === "noor"
                    ? "rounded-ee-md bg-secondary text-secondary-foreground"
                    : "rounded-es-md bg-gradient-primary text-primary-foreground",
                )}
              >
                {message.text}
              </p>
            </li>
          ))}
        </ul>

        <form
          className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] gap-3"
          onSubmit={(e) => e.preventDefault()}
        >
          <label className="sr-only" htmlFor="assistant-input">
            اكتب رسالتك
          </label>
          <input
            id="assistant-input"
            type="text"
            disabled
            placeholder="الكتابة غير مفعّلة بعد"
            className="min-h-14 rounded-full border-2 border-input bg-muted px-5 text-lg text-foreground placeholder:text-muted-foreground"
          />
          <button type="submit" disabled aria-label="إرسال" className={buttonStyles({ size: "lg" })}>
            <Send className="rtl:-scale-x-100" aria-hidden="true" />
          </button>
        </form>
      </Card>
    </AppShell>
  );
}
