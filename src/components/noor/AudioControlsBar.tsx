import { useEffect, useState } from "react";
import { Play, RotateCcw, Square, Volume2, VolumeX } from "lucide-react";

import { buttonStyles } from "@/components/noor/button-styles";
import { toArabicDigits } from "@/lib/arabic";
import {
  getAudioPreferences,
  getPlaybackState,
  playAudioFile,
  playNoorClip,
  stopAudio,
  subscribeAudioPreferences,
  subscribePlaybackState,
  updateAudioPreferences,
} from "@/lib/audio";
import { getNoorVoiceClip, type NoorVoiceClipId } from "@/lib/noor-voice-registry";
import { cn } from "@/lib/utils";

export function AudioControlsBar({
  clipId = "welcome_full",
  audioUrl,
  playLabel = "استمع إلى نور",
  replayLabel = "إعادة الاستماع",
  showPlayButton = true,
  compact = false,
  className,
}: {
  clipId?: NoorVoiceClipId | undefined;
  audioUrl?: string | undefined;
  playLabel?: string | undefined;
  replayLabel?: string | undefined;
  showPlayButton?: boolean | undefined;
  compact?: boolean | undefined;
  className?: string | undefined;
}) {
  const [prefs, setPrefs] = useState(() => getAudioPreferences());
  const [playback, setPlayback] = useState(() => getPlaybackState());
  const [hasPlayedOnce, setHasPlayedOnce] = useState(false);

  const targetUrl = audioUrl ?? getNoorVoiceClip(clipId).url;

  useEffect(() => {
    setPrefs(getAudioPreferences());
    setPlayback(getPlaybackState());
    const unsubPrefs = subscribeAudioPreferences(setPrefs);
    const unsubPlayback = subscribePlaybackState(setPlayback);
    return () => {
      unsubPrefs();
      unsubPlayback();
    };
  }, []);

  const volumePercent = Math.round(prefs.volume * 100);
  const isPlayingThis = playback.playing && playback.audioUrl === targetUrl;

  async function handlePlay() {
    if (prefs.muted) {
      updateAudioPreferences({ muted: false, volume: prefs.volume <= 0.01 ? 0.9 : prefs.volume });
    }
    setHasPlayedOnce(true);
    if (audioUrl) {
      await playAudioFile(audioUrl);
    } else {
      await playNoorClip(clipId);
    }
  }

  return (
    <div className={cn("space-y-2", className)}>
      <div
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-secondary/45 px-3 py-2"
        role="group"
        aria-label="التحكم بصوت نور الرسمي (MP3)"
      >
        {showPlayButton && (
          <button
            type="button"
            onClick={() => void handlePlay()}
            aria-pressed={isPlayingThis}
            className={buttonStyles({ variant: isPlayingThis ? "gold" : "primary", size: "sm" })}
          >
            {hasPlayedOnce || isPlayingThis ? (
              <RotateCcw className="size-4" aria-hidden="true" />
            ) : (
              <Play className="size-4" aria-hidden="true" />
            )}
            {isPlayingThis ? replayLabel : hasPlayedOnce ? replayLabel : playLabel}
          </button>
        )}

        <button
          type="button"
          onClick={() => stopAudio()}
          disabled={!playback.playing}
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

      {playback.error && (
        <p role="alert" className="text-xs font-bold text-destructive">
          {playback.error}
        </p>
      )}
    </div>
  );
}
