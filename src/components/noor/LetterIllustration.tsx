import type { IllustrationKey } from "@/lib/arabic-letters";
import { cn } from "@/lib/utils";

/**
 * Original vector cartoon storybook illustrations for all 28 practice words.
 * Guaranteed crisp at any resolution with zero external image dependencies.
 */
export function LetterIllustration({
  kind,
  alt,
  className,
}: {
  kind: IllustrationKey;
  alt: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 160 160" role="img" aria-label={alt} className={cn("select-none", className)}>
      <defs>
        <radialGradient id={`bg-${kind}`} cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#FFFDF6" />
          <stop offset="100%" stopColor="#F3EBFF" />
        </radialGradient>
      </defs>
      <rect
        x="6"
        y="6"
        width="148"
        height="148"
        rx="34"
        fill={`url(#bg-${kind})`}
        stroke="#DFCCF9"
        strokeWidth="4"
      />
      <circle cx="30" cy="30" r="5" fill="#FDE047" opacity="0.7" />
      <circle cx="132" cy="34" r="4" fill="#C4B5FD" opacity="0.8" />
      {renderArtwork(kind)}
    </svg>
  );
}

function renderArtwork(kind: IllustrationKey) {
  switch (kind) {
    case "rabbit":
      return (
        <g>
          <ellipse
            cx="64"
            cy="48"
            rx="11"
            ry="26"
            fill="#F5EDE6"
            stroke="#8B7355"
            strokeWidth="3"
            transform="rotate(-10 64 48)"
          />
          <ellipse
            cx="96"
            cy="48"
            rx="11"
            ry="26"
            fill="#F5EDE6"
            stroke="#8B7355"
            strokeWidth="3"
            transform="rotate(10 96 48)"
          />
          <ellipse cx="64" cy="50" rx="5" ry="17" fill="#FBCFE8" transform="rotate(-10 64 50)" />
          <ellipse cx="96" cy="50" rx="5" ry="17" fill="#FBCFE8" transform="rotate(10 96 50)" />
          <ellipse
            cx="80"
            cy="118"
            rx="28"
            ry="22"
            fill="#F5EDE6"
            stroke="#8B7355"
            strokeWidth="3"
          />
          <circle cx="80" cy="84" r="28" fill="#FFF8F2" stroke="#8B7355" strokeWidth="3" />
          <circle cx="69" cy="80" r="4" fill="#2E1065" />
          <circle cx="91" cy="80" r="4" fill="#2E1065" />
          <circle cx="62" cy="88" r="5" fill="#F9A8D4" opacity="0.65" />
          <circle cx="98" cy="88" r="5" fill="#F9A8D4" opacity="0.65" />
          <polygon points="76,87 84,87 80,92" fill="#F472B6" />
          <path
            d="M74 96 Q80 101 86 96"
            fill="none"
            stroke="#8B7355"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>
      );
    case "duck":
      return (
        <g>
          <path
            d="M26 122 Q55 114 80 122 T134 122"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <ellipse
            cx="84"
            cy="102"
            rx="34"
            ry="24"
            fill="#FDE047"
            stroke="#CA8A04"
            strokeWidth="3"
          />
          <circle cx="64" cy="72" r="21" fill="#FEF08A" stroke="#CA8A04" strokeWidth="3" />
          <path
            d="M35 73 Q46 67 48 77 Q42 82 35 73 Z"
            fill="#FB923C"
            stroke="#C2410C"
            strokeWidth="2.5"
          />
          <circle cx="58" cy="67" r="3.5" fill="#1E293B" />
          <path
            d="M76 96 Q98 92 104 106 Q86 112 76 96 Z"
            fill="#FACC15"
            stroke="#CA8A04"
            strokeWidth="2.5"
          />
        </g>
      );
    case "apple":
      return (
        <g>
          <path
            d="M80 46 Q82 32 90 28"
            fill="none"
            stroke="#78350F"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <ellipse
            cx="96"
            cy="38"
            rx="14"
            ry="7"
            fill="#4ADE80"
            stroke="#15803D"
            strokeWidth="2.5"
            transform="rotate(-20 96 38)"
          />
          <path
            d="M80 54 C60 44 38 60 42 88 C45 114 66 130 80 124 C94 130 115 114 118 88 C122 60 100 44 80 54 Z"
            fill="#EF4444"
            stroke="#991B1B"
            strokeWidth="3.5"
          />
          <ellipse
            cx="60"
            cy="76"
            rx="6"
            ry="13"
            fill="#FCA5A5"
            opacity="0.6"
            transform="rotate(-15 60 76)"
          />
          <path
            d="M72 95 Q80 102 88 95"
            fill="none"
            stroke="#7F1D1D"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="68" cy="84" r="3" fill="#450A0A" />
          <circle cx="92" cy="84" r="3" fill="#450A0A" />
        </g>
      );
    case "fox":
      return (
        <g>
          <path
            d="M98 118 Q134 126 128 96 Q116 96 104 108 Z"
            fill="#FB923C"
            stroke="#9A3412"
            strokeWidth="3"
          />
          <polygon points="48,66 56,34 74,56" fill="#F97316" stroke="#9A3412" strokeWidth="3" />
          <polygon points="112,66 104,34 86,56" fill="#F97316" stroke="#9A3412" strokeWidth="3" />
          <ellipse
            cx="80"
            cy="86"
            rx="34"
            ry="28"
            fill="#FB923C"
            stroke="#9A3412"
            strokeWidth="3"
          />
          <path
            d="M48 88 Q64 114 80 114 Q96 114 112 88 Q96 96 80 86 Q64 96 48 88 Z"
            fill="#FFF7ED"
          />
          <circle cx="66" cy="80" r="4" fill="#1E293B" />
          <circle cx="94" cy="80" r="4" fill="#1E293B" />
          <circle cx="80" cy="96" r="5" fill="#1E293B" />
        </g>
      );
    case "camel":
      return (
        <g>
          <path d="M24 128 H136" stroke="#FBBF24" strokeWidth="6" strokeLinecap="round" />
          <rect x="54" y="102" width="8" height="24" rx="4" fill="#D97706" />
          <rect x="68" y="102" width="8" height="24" rx="4" fill="#B45309" />
          <rect x="94" y="102" width="8" height="24" rx="4" fill="#D97706" />
          <rect x="106" y="102" width="8" height="24" rx="4" fill="#B45309" />
          <path
            d="M46 98 Q48 78 65 76 Q82 48 96 76 Q114 78 118 96 Q104 110 80 108 Q54 110 46 98 Z"
            fill="#F59E0B"
            stroke="#92400E"
            strokeWidth="3"
          />
          <path
            d="M48 90 Q32 76 38 56 Q44 48 54 54 L52 66 Q44 74 52 84"
            fill="#F59E0B"
            stroke="#92400E"
            strokeWidth="3"
          />
          <circle cx="44" cy="56" r="2.5" fill="#1E293B" />
        </g>
      );
    case "horse":
      return (
        <g>
          <rect x="52" y="100" width="9" height="28" rx="4" fill="#92400E" />
          <rect x="68" y="100" width="9" height="28" rx="4" fill="#78350F" />
          <rect x="94" y="100" width="9" height="28" rx="4" fill="#92400E" />
          <ellipse
            cx="82"
            cy="92"
            rx="32"
            ry="20"
            fill="#B45309"
            stroke="#451A03"
            strokeWidth="3"
          />
          <path
            d="M56 84 L46 48 Q56 40 66 48 L72 80"
            fill="#B45309"
            stroke="#451A03"
            strokeWidth="3"
          />
          <path
            d="M46 48 L32 62 Q34 72 44 68 L56 60"
            fill="#D97706"
            stroke="#451A03"
            strokeWidth="3"
          />
          <path
            d="M62 46 Q74 56 70 76"
            fill="none"
            stroke="#451A03"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <circle cx="48" cy="54" r="3" fill="#1E293B" />
          <path
            d="M112 88 Q128 96 122 118"
            fill="none"
            stroke="#451A03"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </g>
      );
    case "sheep":
      return (
        <g>
          <rect x="60" y="108" width="8" height="20" rx="4" fill="#334155" />
          <rect x="92" y="108" width="8" height="20" rx="4" fill="#334155" />
          <g fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="3">
            <circle cx="62" cy="84" r="20" />
            <circle cx="98" cy="84" r="20" />
            <circle cx="80" cy="70" r="22" />
            <circle cx="80" cy="98" r="20" />
          </g>
          <ellipse
            cx="52"
            cy="80"
            rx="17"
            ry="19"
            fill="#475569"
            stroke="#1E293B"
            strokeWidth="2.5"
          />
          <ellipse cx="36" cy="76" rx="8" ry="5" fill="#475569" transform="rotate(-25 36 76)" />
          <circle cx="46" cy="76" r="3" fill="#FFFFFF" />
          <circle cx="56" cy="76" r="3" fill="#FFFFFF" />
          <path
            d="M47 86 Q52 90 57 86"
            fill="none"
            stroke="#F8FAFC"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>
      );
    case "bear":
      return (
        <g>
          <circle cx="52" cy="52" r="14" fill="#92400E" stroke="#451A03" strokeWidth="3" />
          <circle cx="108" cy="52" r="14" fill="#92400E" stroke="#451A03" strokeWidth="3" />
          <circle cx="52" cy="52" r="7" fill="#FDE68A" />
          <circle cx="108" cy="52" r="7" fill="#FDE68A" />
          <ellipse
            cx="80"
            cy="116"
            rx="30"
            ry="22"
            fill="#B45309"
            stroke="#451A03"
            strokeWidth="3"
          />
          <circle cx="80" cy="80" r="32" fill="#B45309" stroke="#451A03" strokeWidth="3" />
          <ellipse cx="80" cy="90" rx="16" ry="12" fill="#FDE68A" />
          <circle cx="68" cy="74" r="4" fill="#1E293B" />
          <circle cx="92" cy="74" r="4" fill="#1E293B" />
          <ellipse cx="80" cy="86" rx="6" ry="4" fill="#451A03" />
          <path
            d="M74 94 Q80 98 86 94"
            fill="none"
            stroke="#451A03"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>
      );
    case "corn":
      return (
        <g>
          <ellipse
            cx="80"
            cy="74"
            rx="20"
            ry="42"
            fill="#FACC15"
            stroke="#CA8A04"
            strokeWidth="3"
          />
          <path
            d="M68 48 H92 M64 64 H96 M64 80 H96 M68 96 H92"
            stroke="#EAB308"
            strokeWidth="2.5"
          />
          <path d="M74 40 V106 M86 40 V106" stroke="#EAB308" strokeWidth="2.5" />
          <path
            d="M58 84 Q48 118 80 128 Q66 106 64 84 Z"
            fill="#4ADE80"
            stroke="#15803D"
            strokeWidth="3"
          />
          <path
            d="M102 84 Q112 118 80 128 Q94 106 96 84 Z"
            fill="#22C55E"
            stroke="#15803D"
            strokeWidth="3"
          />
        </g>
      );
    case "pomegranate":
      return (
        <g>
          <polygon
            points="66,42 73,30 80,38 87,30 94,42"
            fill="#DC2626"
            stroke="#7F1D1D"
            strokeWidth="2.5"
          />
          <circle cx="80" cy="86" r="38" fill="#E11D48" stroke="#881337" strokeWidth="3.5" />
          <circle cx="66" cy="74" r="5" fill="#FDA4AF" opacity="0.65" />
          <circle cx="90" cy="96" r="4" fill="#FFE4E6" opacity="0.7" />
          <circle cx="76" cy="102" r="4" fill="#FFE4E6" opacity="0.7" />
          <circle cx="88" cy="80" r="4" fill="#FFE4E6" opacity="0.7" />
        </g>
      );
    case "giraffe":
      return (
        <g>
          <rect x="64" y="106" width="8" height="26" rx="4" fill="#F59E0B" />
          <rect x="90" y="106" width="8" height="26" rx="4" fill="#D97706" />
          <ellipse
            cx="82"
            cy="98"
            rx="24"
            ry="16"
            fill="#FBBF24"
            stroke="#92400E"
            strokeWidth="3"
          />
          <path d="M66 90 L70 42 L84 44 L80 90" fill="#FBBF24" stroke="#92400E" strokeWidth="3" />
          <ellipse
            cx="76"
            cy="40"
            rx="16"
            ry="12"
            fill="#FDE047"
            stroke="#92400E"
            strokeWidth="3"
          />
          <line x1="72" y1="24" x2="72" y2="30" stroke="#92400E" strokeWidth="3" />
          <line x1="82" y1="24" x2="82" y2="30" stroke="#92400E" strokeWidth="3" />
          <circle cx="72" cy="23" r="3" fill="#92400E" />
          <circle cx="82" cy="23" r="3" fill="#92400E" />
          <circle cx="78" cy="96" r="5" fill="#B45309" />
          <circle cx="92" cy="98" r="4" fill="#B45309" />
          <circle cx="74" cy="64" r="4" fill="#B45309" />
          <circle cx="70" cy="38" r="3" fill="#1E293B" />
        </g>
      );
    case "fish":
      return (
        <g>
          <polygon points="104,80 132,58 132,102" fill="#0EA5E9" stroke="#0369A1" strokeWidth="3" />
          <ellipse
            cx="72"
            cy="80"
            rx="38"
            ry="26"
            fill="#38BDF8"
            stroke="#0369A1"
            strokeWidth="3"
          />
          <path d="M62 56 Q72 38 84 56" fill="#7DD3FC" stroke="#0369A1" strokeWidth="3" />
          <circle cx="50" cy="74" r="5" fill="#FFFFFF" />
          <circle cx="49" cy="74" r="2.5" fill="#0F172A" />
          <path
            d="M62 72 Q70 80 62 88"
            fill="none"
            stroke="#0284C7"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="28" cy="54" r="4" fill="#BAE6FD" />
          <circle cx="22" cy="42" r="3" fill="#BAE6FD" />
        </g>
      );
    case "sun":
      return (
        <g>
          <g stroke="#F59E0B" strokeWidth="5" strokeLinecap="round">
            <line x1="80" y1="22" x2="80" y2="36" />
            <line x1="80" y1="124" x2="80" y2="138" />
            <line x1="22" y1="80" x2="36" y2="80" />
            <line x1="124" y1="80" x2="138" y2="80" />
            <line x1="39" y1="39" x2="49" y2="49" />
            <line x1="111" y1="111" x2="121" y2="121" />
            <line x1="121" y1="39" x2="111" y2="49" />
            <line x1="49" y1="111" x2="39" y2="121" />
          </g>
          <circle cx="80" cy="80" r="34" fill="#FDE047" stroke="#F59E0B" strokeWidth="4" />
          <circle cx="68" cy="74" r="4" fill="#78350F" />
          <circle cx="92" cy="74" r="4" fill="#78350F" />
          <path
            d="M68 88 Q80 98 92 88"
            fill="none"
            stroke="#78350F"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      );
    case "falcon":
      return (
        <g>
          <path
            d="M32 76 Q58 46 80 66 Q102 46 128 76 Q104 78 80 94 Q56 78 32 76 Z"
            fill="#92400E"
            stroke="#451A03"
            strokeWidth="3"
          />
          <ellipse
            cx="80"
            cy="88"
            rx="18"
            ry="26"
            fill="#B45309"
            stroke="#451A03"
            strokeWidth="3"
          />
          <circle cx="80" cy="54" r="14" fill="#FDE68A" stroke="#451A03" strokeWidth="3" />
          <polygon points="75,54 85,54 80,64" fill="#F59E0B" />
          <circle cx="74" cy="50" r="2.5" fill="#1E293B" />
          <circle cx="86" cy="50" r="2.5" fill="#1E293B" />
        </g>
      );
    case "frog":
      return (
        <g>
          <circle cx="58" cy="56" r="13" fill="#4ADE80" stroke="#15803D" strokeWidth="3" />
          <circle cx="102" cy="56" r="13" fill="#4ADE80" stroke="#15803D" strokeWidth="3" />
          <circle cx="58" cy="56" r="6" fill="#FFFFFF" />
          <circle cx="102" cy="56" r="6" fill="#FFFFFF" />
          <circle cx="58" cy="56" r="3" fill="#0F172A" />
          <circle cx="102" cy="56" r="3" fill="#0F172A" />
          <ellipse
            cx="80"
            cy="92"
            rx="38"
            ry="28"
            fill="#4ADE80"
            stroke="#15803D"
            strokeWidth="3.5"
          />
          <ellipse cx="80" cy="100" rx="24" ry="14" fill="#BBF7D0" />
          <path
            d="M62 84 Q80 98 98 84"
            fill="none"
            stroke="#14532D"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      );
    case "plane":
      return (
        <g>
          <polygon
            points="72,66 44,36 58,36 92,66"
            fill="#60A5FA"
            stroke="#1D4ED8"
            strokeWidth="3"
          />
          <polygon
            points="72,94 44,124 58,124 92,94"
            fill="#60A5FA"
            stroke="#1D4ED8"
            strokeWidth="3"
          />
          <path
            d="M32 80 Q50 66 116 68 Q134 72 134 80 Q134 88 116 92 Q50 94 32 80 Z"
            fill="#F8FAFC"
            stroke="#1E40AF"
            strokeWidth="3.5"
          />
          <polygon points="34,74 26,56 42,68" fill="#EF4444" stroke="#991B1B" strokeWidth="2.5" />
          <circle cx="104" cy="78" r="5" fill="#93C5FD" />
          <circle cx="88" cy="78" r="5" fill="#93C5FD" />
          <circle cx="72" cy="78" r="5" fill="#93C5FD" />
        </g>
      );
    case "envelope":
      return (
        <g>
          <rect
            x="28"
            y="48"
            width="104"
            height="68"
            rx="14"
            fill="#FFFBEB"
            stroke="#B45309"
            strokeWidth="3.5"
          />
          <path
            d="M32 54 L80 90 L128 54"
            fill="#FDE68A"
            stroke="#B45309"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <circle cx="80" cy="88" r="9" fill="#EF4444" stroke="#991B1B" strokeWidth="2.5" />
        </g>
      );
    case "grapes":
      return (
        <g>
          <path d="M80 34 V48" stroke="#78350F" strokeWidth="5" strokeLinecap="round" />
          <ellipse
            cx="94"
            cy="38"
            rx="14"
            ry="7"
            fill="#4ADE80"
            stroke="#15803D"
            strokeWidth="2.5"
            transform="rotate(-18 94 38)"
          />
          <g fill="#9333EA" stroke="#581C87" strokeWidth="2.5">
            <circle cx="64" cy="60" r="12" />
            <circle cx="80" cy="60" r="12" />
            <circle cx="96" cy="60" r="12" />
            <circle cx="70" cy="78" r="12" />
            <circle cx="90" cy="78" r="12" />
            <circle cx="80" cy="96" r="12" />
            <circle cx="80" cy="114" r="11" />
          </g>
        </g>
      );
    case "gazelle":
      return (
        <g>
          <path
            d="M68 42 Q64 26 70 22 M84 42 Q88 26 82 22"
            fill="none"
            stroke="#78350F"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <rect x="58" y="102" width="7" height="26" rx="3" fill="#B45309" />
          <rect x="92" y="102" width="7" height="26" rx="3" fill="#B45309" />
          <ellipse
            cx="80"
            cy="94"
            rx="26"
            ry="17"
            fill="#F59E0B"
            stroke="#78350F"
            strokeWidth="3"
          />
          <path d="M64 88 L68 50 L82 52 L78 88" fill="#F59E0B" stroke="#78350F" strokeWidth="3" />
          <ellipse
            cx="74"
            cy="48"
            rx="15"
            ry="11"
            fill="#FBBF24"
            stroke="#78350F"
            strokeWidth="3"
          />
          <circle cx="70" cy="46" r="3" fill="#1E293B" />
        </g>
      );
    case "butterfly":
      return (
        <g>
          <ellipse
            cx="54"
            cy="66"
            rx="24"
            ry="20"
            fill="#F472B6"
            stroke="#9D174D"
            strokeWidth="3"
          />
          <ellipse
            cx="106"
            cy="66"
            rx="24"
            ry="20"
            fill="#F472B6"
            stroke="#9D174D"
            strokeWidth="3"
          />
          <ellipse
            cx="58"
            cy="100"
            rx="18"
            ry="15"
            fill="#A855F7"
            stroke="#581C87"
            strokeWidth="3"
          />
          <ellipse
            cx="102"
            cy="100"
            rx="18"
            ry="15"
            fill="#A855F7"
            stroke="#581C87"
            strokeWidth="3"
          />
          <circle cx="54" cy="66" r="8" fill="#FDE047" />
          <circle cx="106" cy="66" r="8" fill="#FDE047" />
          <rect x="75" y="52" width="10" height="58" rx="5" fill="#4C1D95" />
          <path
            d="M78 52 Q70 34 62 36 M82 52 Q90 34 98 36"
            fill="none"
            stroke="#4C1D95"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      );
    case "pen":
      return (
        <g transform="rotate(-35 80 80)">
          <rect
            x="66"
            y="34"
            width="28"
            height="72"
            rx="6"
            fill="#6366F1"
            stroke="#312E81"
            strokeWidth="3"
          />
          <rect
            x="66"
            y="34"
            width="28"
            height="14"
            rx="4"
            fill="#F472B6"
            stroke="#831843"
            strokeWidth="3"
          />
          <polygon points="66,106 94,106 80,132" fill="#FDE68A" stroke="#78350F" strokeWidth="3" />
          <polygon points="75,122 85,122 80,132" fill="#1E293B" />
        </g>
      );
    case "book":
      return (
        <g>
          <path
            d="M26 48 Q54 40 80 52 Q106 40 134 48 V116 Q106 108 80 120 Q54 108 26 116 Z"
            fill="#FFFFFF"
            stroke="#5B21B6"
            strokeWidth="4"
          />
          <line x1="80" y1="52" x2="80" y2="120" stroke="#7C3AED" strokeWidth="3.5" />
          <path
            d="M38 68 H68 M38 82 H68 M38 96 H62"
            stroke="#C4B5FD"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M92 68 H122 M92 82 H122 M92 96 H116"
            stroke="#C4B5FD"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
      );
    case "lemon":
      return (
        <g>
          <ellipse
            cx="96"
            cy="44"
            rx="14"
            ry="7"
            fill="#4ADE80"
            stroke="#15803D"
            strokeWidth="2.5"
            transform="rotate(-20 96 44)"
          />
          <path
            d="M34 84 Q56 46 80 48 Q104 46 126 84 Q104 122 80 120 Q56 122 34 84 Z"
            fill="#FACC15"
            stroke="#CA8A04"
            strokeWidth="3.5"
          />
          <ellipse cx="64" cy="70" rx="8" ry="5" fill="#FEF9C3" transform="rotate(-20 64 70)" />
        </g>
      );
    case "banana":
      return (
        <g>
          <path
            d="M38 104 Q76 122 114 72 Q122 54 114 38 Q128 60 122 88 Q104 128 54 122 Q34 118 38 104 Z"
            fill="#FDE047"
            stroke="#CA8A04"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <rect x="110" y="34" width="8" height="10" rx="3" fill="#78350F" />
        </g>
      );
    case "bee":
      return (
        <g>
          <ellipse
            cx="64"
            cy="54"
            rx="16"
            ry="20"
            fill="#E0F2FE"
            stroke="#0284C7"
            strokeWidth="3"
            transform="rotate(-20 64 54)"
          />
          <ellipse
            cx="96"
            cy="54"
            rx="16"
            ry="20"
            fill="#E0F2FE"
            stroke="#0284C7"
            strokeWidth="3"
            transform="rotate(20 96 54)"
          />
          <ellipse
            cx="80"
            cy="92"
            rx="34"
            ry="24"
            fill="#FACC15"
            stroke="#451A03"
            strokeWidth="3.5"
          />
          <path d="M68 70 V114 M84 68 V116 M98 73 V111" stroke="#1E293B" strokeWidth="7" />
          <circle cx="56" cy="88" r="3.5" fill="#1E293B" />
          <path
            d="M52 98 Q58 103 64 98"
            fill="none"
            stroke="#1E293B"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>
      );
    case "crescent":
      return (
        <g>
          <path
            d="M96 36 C64 36 42 60 44 90 C46 116 70 132 100 124 C78 122 66 104 68 82 C70 58 82 44 96 36 Z"
            fill="#FACC15"
            stroke="#CA8A04"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <polygon
            points="108,54 112,62 121,63 114,69 116,78 108,73 100,78 102,69 95,63 104,62"
            fill="#FDE047"
            stroke="#CA8A04"
            strokeWidth="2"
          />
        </g>
      );
    case "flower":
      return (
        <g>
          <path d="M80 86 V134" stroke="#16A34A" strokeWidth="6" strokeLinecap="round" />
          <ellipse
            cx="98"
            cy="112"
            rx="14"
            ry="7"
            fill="#4ADE80"
            stroke="#15803D"
            strokeWidth="2.5"
            transform="rotate(-25 98 112)"
          />
          <g fill="#A855F7" stroke="#6B21A8" strokeWidth="2.5">
            <circle cx="80" cy="46" r="15" />
            <circle cx="102" cy="64" r="15" />
            <circle cx="92" cy="88" r="15" />
            <circle cx="68" cy="88" r="15" />
            <circle cx="58" cy="64" r="15" />
          </g>
          <circle cx="80" cy="68" r="14" fill="#FDE047" stroke="#CA8A04" strokeWidth="3" />
        </g>
      );
    case "hand":
      return (
        <g>
          <rect
            x="52"
            y="72"
            width="56"
            height="50"
            rx="22"
            fill="#FDBA74"
            stroke="#9A3412"
            strokeWidth="3"
          />
          <rect
            x="54"
            y="38"
            width="11"
            height="40"
            rx="5.5"
            fill="#FDBA74"
            stroke="#9A3412"
            strokeWidth="3"
          />
          <rect
            x="69"
            y="30"
            width="11"
            height="46"
            rx="5.5"
            fill="#FDBA74"
            stroke="#9A3412"
            strokeWidth="3"
          />
          <rect
            x="84"
            y="34"
            width="11"
            height="44"
            rx="5.5"
            fill="#FDBA74"
            stroke="#9A3412"
            strokeWidth="3"
          />
          <rect
            x="98"
            y="46"
            width="10"
            height="36"
            rx="5"
            fill="#FDBA74"
            stroke="#9A3412"
            strokeWidth="3"
          />
          <rect
            x="34"
            y="76"
            width="24"
            height="12"
            rx="6"
            fill="#FDBA74"
            stroke="#9A3412"
            strokeWidth="3"
            transform="rotate(-30 46 82)"
          />
        </g>
      );
  }
}
