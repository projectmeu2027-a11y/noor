import { useEffect, useState } from "react";
import { Square, Volume2, VolumeX } from "lucide-react";

import { buttonStyles } from "@/components/noor/button-styles";
import {
  getAudioPreferences,
  getPlaybackState,
  playNoorClip,
  stopAudio,
  subscribePlaybackState,
  updateAudioPreferences,
} from "@/lib/audio";
import { getNoorVoiceClip, type NoorVoiceClipId } from "@/lib/noor-voice-registry";
import { cn } from "@/lib/utils";

/**
 * Compact button that plays a single verified clip from Noor's official MP3 voice.
 * Automatically toggles to Stop while that clip is playing and never overlaps audio.
 */
export function NoorVoiceButton({
  clipId,
  label,
  variant = "soft",
  size = "sm",
  className,
}: {
  clipId: NoorVoiceClipId;
  label?: string | undefined;
  variant?: "primary" | "soft" | "outline" | "gold" | undefined;
  size?: "sm" | "md" | "lg" | undefined;
  className?: string | undefined;
}) {
  const clip = getNoorVoiceClip(clipId);
  const [playback, setPlayback] = useState(() => getPlaybackState());

  useEffect(() => {
    setPlayback(getPlaybackState());
    return subscribePlaybackState(setPlayback);
  }, []);

  const isPlayingThis = playback.playing && playback.clipId === clipId;

  function handleClick() {
    if (isPlayingThis) {
      stopAudio();
      return;
    }
    const prefs = getAudioPreferences();
    if (prefs.muted) {
      updateAudioPreferences({ muted: false, volume: prefs.volume <= 0.01 ? 0.9 : prefs.volume });
    }
    void playNoorClip(clipId);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={isPlayingThis}
      title={clip.text}
      className={cn(buttonStyles({ variant: isPlayingThis ? "gold" : variant, size }), className)}
    >
      {isPlayingThis ? (
        <Square className="size-4" aria-hidden="true" />
      ) : (
        <Volume2 className="size-4" aria-hidden="true" />
      )}
      {isPlayingThis ? "إيقاف" : (label ?? `«${clip.text}»`)}
    </button>
  );
}

/**
 * Honest visual notice shown where Noor displays text whose matching MP3 recording
 * has not yet been recorded in her official voice. Never triggers synthetic TTS.
 */
export function MissingVoiceNotice({
  label = "التسجيل الصوتي بصوت نور الرسمي غير متوفر لهذه العبارة بعد",
  className,
}: {
  label?: string | undefined;
  className?: string | undefined;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground",
        className,
      )}
    >
      <VolumeX className="size-3.5 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}
