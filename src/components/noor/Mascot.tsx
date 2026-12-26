import { useEffect, useState } from "react";

import { getPlaybackState, subscribePlaybackState } from "@/lib/audio";
import { getNoorStateSpec, OFFICIAL_NOOR_DEFAULT_IMAGE, type NoorState } from "@/lib/noor-states";
import { cn } from "@/lib/utils";

interface MascotProps {
  className?: string;
  /** True only for the first image a visitor sees on the page. */
  priority?: boolean;
  float?: boolean;
  /** Optional official Noor emotional/activity state (16 states). */
  state?: NoorState;
  /** Pulses smoothly while Noor is speaking Arabic aloud (manual override). */
  speaking?: boolean;
  /** Automatically pulse in sync with the centralized official Noor MP3 player. */
  syncWithVoice?: boolean;
}

/** Official 2D Noor character cropped directly from the approved reference images. */
export function Mascot({
  className,
  priority = false,
  float = false,
  state,
  speaking = false,
  syncWithVoice = true,
}: MascotProps) {
  const [isVoicePlaying, setIsVoicePlaying] = useState(
    () => syncWithVoice && getPlaybackState().playing,
  );

  useEffect(() => {
    if (!syncWithVoice) {
      setIsVoicePlaying(false);
      return;
    }
    setIsVoicePlaying(getPlaybackState().playing);
    return subscribePlaybackState((playback) => {
      setIsVoicePlaying(playback.playing);
    });
  }, [syncWithVoice]);

  const isTalking = speaking || (syncWithVoice && isVoicePlaying);
  const spec = state ? getNoorStateSpec(state) : undefined;
  const src = spec?.imageUrl ?? OFFICIAL_NOOR_DEFAULT_IMAGE;
  const alt = spec ? `نور — ${spec.label}` : "نور، البومة الصغيرة الرسمية";
  const motion = isTalking
    ? "animate-noor-talk"
    : (spec?.motionClass ?? (float ? "animate-float" : ""));

  return (
    <img
      src={src}
      alt={alt}
      width={502}
      height={502}
      data-speaking={isTalking ? "true" : "false"}
      {...(priority ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
      className={cn(
        "aspect-square h-auto w-40 select-none rounded-3xl object-cover shadow-soft transition-all duration-300",
        isTalking && "ring-4 ring-gold/70 shadow-pop-gold",
        motion,
        className,
      )}
    />
  );
}
