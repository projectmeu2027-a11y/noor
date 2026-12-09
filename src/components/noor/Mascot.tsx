import owl from "@/assets/noor-owl.webp.asset.json";
import { cn } from "@/lib/utils";

interface MascotProps {
  className?: string;
  /** True only for the first image a visitor sees on the page. */
  priority?: boolean;
  float?: boolean;
}

/** Noor the owl. Swap the asset pointer when the official 3D model arrives. */
export function Mascot({ className, priority = false, float = false }: MascotProps) {
  return (
    <img
      src={owl.url}
      alt="نور، البومة الصغيرة"
      width={640}
      height={640}
      {...(priority ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
      className={cn("h-auto w-40 select-none drop-shadow-xl", float && "animate-float", className)}
    />
  );
}
