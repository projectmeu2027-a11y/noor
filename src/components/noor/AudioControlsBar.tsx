import { useEffect, useState } from "react";
import { RotateCcw, Square, Volume2, VolumeX } from "lucide-react";

import { buttonStyles } from "@/components/noor/button-styles";
import { toArabicDigits } from "@/lib/arabic";
import {
  getAudioPreferences,
  getSpeechState,
  speakArabic,
  stopSpeaking,
  subscribeAudioPreferences,
  subscribeSpeechState,
  updateAudioPreferences,
} from "@/lib/audio";
import { cn } from "@/lib/utils";

export function AudioControlsBar({
  replayText,
  compact = false,
  className,
}: {
  replayText?: string | undefined;
  compact?: boolean | undefined;
  className?: string | undefined;
}) {
  const [prefs, setPrefs] = useState(() => getAudioPreferences());
  const [speech, setSpeech] = useState(() => getSpeechState());

  useEffect(() => {
    setPrefs(getAudioPreferences());
    setSpeech(getSpeechState());
    const unsubPrefs = subscribeAudioPreferences(setPrefs);
    const unsubSpeech = subscribeSpeechState(setSpeech);
    return () => {
      unsubPrefs();
      unsubSpeech();
    };
  }, []);

  const volumePercent = Math.round(prefs.volume * 100);

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-secondary/45 px-3 py-2",
        className,
      )}
      role="group"
      aria-label="التحكم بالصوت"
    >
      {replayText && (
        <button
          type="button"
          onClick={() => void speakArabic(replayText, { force: true })}
          className={buttonStyles({ variant: "soft", size: "sm" })}
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          إعادة الاستماع
        </button>
      )}

      <button
        type="button"
        onClick={() => stopSpeaking()}
        disabled={!speech.speaking}
        aria-label="إيقاف الصوت"
        className={buttonStyles({ variant: "outline", size: "sm" })}
      >
        <Square className="size-4" aria-hidden="true" />
        إيقاف
      </button>

      <button
        type="button"
        aria-pressed={prefs.muted}
        aria-label={prefs.muted ? "إلغاء كتم الصوت" : "كتم الصوت"}
        onClick={() => updateAudioPreferences({ muted: !prefs.muted })}
        className={buttonStyles({ variant: prefs.muted ? "gold" : "outline", size: "sm" })}
      >
        {prefs.muted ? (
          <VolumeX className="size-4" aria-hidden="true" />
        ) : (
          <Volume2 className="size-4" aria-hidden="true" />
        )}
        {compact ? "" : prefs.muted ? "مكتوم" : "الصوت"}
      </button>

      <label className="flex items-center gap-2 text-xs font-bold text-foreground">
        <span className="sr-only">مستوى الصوت</span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={prefs.muted ? 0 : volumePercent}
          onChange={(e) => {
            const nextVol = Number(e.target.value) / 100;
            updateAudioPreferences({ volume: nextVol, muted: nextVol <= 0.01 });
          }}
          className="h-2 w-20 accent-primary"
          aria-label="مستوى الصوت"
        />
        <span className="min-w-9 text-center font-display">
          {toArabicDigits(prefs.muted ? 0 : volumePercent)}٪
        </span>
      </label>
    </div>
  );
}
