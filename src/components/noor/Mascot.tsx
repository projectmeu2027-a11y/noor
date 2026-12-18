import { getNoorStateSpec, OFFICIAL_NOOR_DEFAULT_IMAGE, type NoorState } from "@/lib/noor-states";
import { cn } from "@/lib/utils";

interface MascotProps {
  className?: string;
  /** True only for the first image a visitor sees on the page. */
  priority?: boolean;
  float?: boolean;
  /** Optional official Noor emotional/activity state (16 states). */
  state?: NoorState;
  /** Pulses smoothly while Noor is speaking Arabic aloud. */
  speaking?: boolean;
}

/** Official Noor character cropped directly from the approved reference images. */
export function Mascot({
  className,
  priority = false,
  float = false,
  state,
  speaking = false,
}: MascotProps) {
  const spec = state ? getNoorStateSpec(state) : undefined;
  const src = spec?.imageUrl ?? OFFICIAL_NOOR_DEFAULT_IMAGE;
  const alt = spec ? `نور — ${spec.label}` : "نور، البومة الصغيرة الرسمية";
  const motion = speaking
    ? "animate-noor-talk"
    : (spec?.motionClass ?? (float ? "animate-float" : ""));

  return (
    <img
      src={src}
      alt={alt}
      width={502}
      height={502}
      {...(priority ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
      className={cn(
        "aspect-square h-auto w-40 select-none rounded-3xl object-cover shadow-soft transition-all duration-300",
        speaking && "ring-4 ring-gold/70 shadow-pop-gold",
        motion,
        className,
      )}
    />
  );
}
