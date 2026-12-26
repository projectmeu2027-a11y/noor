import { Volume2 } from "lucide-react";

import { AudioControlsBar } from "@/components/noor/AudioControlsBar";
import { Card } from "@/components/noor/ui-bits";
import { NOOR_UNIT1_WELCOME_TEXT, SPEECH_EVALUATION_NOTE } from "@/lib/audio";

/** The voice preview uses the same approved recording as the learning pages. */
export function VoiceLabCard() {
  return (
    <Card className="space-y-5">
      <h2 className="flex items-center gap-2 text-2xl font-extrabold text-foreground">
        <Volume2 className="size-6 text-primary" aria-hidden="true" />
        تسجيل صوت نور المعتمد (MP3)
      </h2>
      <p className="text-sm text-muted-foreground">{SPEECH_EVALUATION_NOTE}</p>
      <blockquote className="rounded-3xl bg-secondary/45 p-5 font-display text-lg font-bold text-foreground">
        «{NOOR_UNIT1_WELCOME_TEXT}»
      </blockquote>
      <AudioControlsBar playLabel="استمع إلى ترحيب الوحدة الأولى" />
      <p className="text-xs text-muted-foreground">
        لا تُولَّد أصوات آلية ولا تُرسل بيانات إلى خدمة صوت خارجية. حركة المنقار اليدوية في
        المعاينة تجربة بصرية فقط؛ تشغيل التسجيل يحرك المنقار أثناء التشغيل، وليس مزامنة دقيقة للكلمات.
      </p>
    </Card>
  );
}
