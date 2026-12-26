/*
 * Free, rule-based Arabic reading assistant scoped strictly to Unit 1 («أسرتي»):
 * 1) Unit 1 letters (ا / ى، و، ي، ب، م) from `ARABIC_LETTERS`
 * 2) `curriculumUnits` (Unit 1 «أسرتي» TOC only, respecting awaiting-source status)
 * Zero paid LLM API calls. Zero /noor-preview links. Never invents textbook passages.
 */

import { toArabicDigits } from "@/lib/arabic";
import {
  ARABIC_LETTERS,
  findArabicLetter,
  getSimilarLettersFor,
  type ArabicLetterData,
} from "@/lib/arabic-letters";
import { curriculumUnits, UNIT_1_LETTER_IDS } from "@/lib/curriculum";

export interface AssistantActionLink {
  label: string;
  to: "/letters" | "/games" | "/lessons";
  search?: Record<string, string>;
}

export interface AssistantReply {
  text: string;
  action?: AssistantActionLink | undefined;
}

const HARAKAT_MARKS = new Set(["َ", "ُ", "ِ", "ْ", "ّ", "ً", "ٌ", "ٍ"]);
const MADD_CHARS = new Set(["ا", "ى", "و", "ي"]);

const UNIT_1_LETTERS: ArabicLetterData[] = UNIT_1_LETTER_IDS.map((id) =>
  ARABIC_LETTERS.find((l) => l.id === id),
).filter((l): l is ArabicLetterData => Boolean(l));

export function stripArabicDiacritics(input: string): string {
  return input.replace(/[\u064B-\u065F\u0670]/g, "");
}

/**
 * Simple rule-based syllable/phonetic splitter for general Arabic words.
 */
export function breakArabicWordToSegments(rawWord: string): string[] {
  const cleaned = rawWord.replace(/[^\u0621-\u065F\u0670]/g, "").trim();
  if (!cleaned) return [];

  const plainTarget = stripArabicDiacritics(cleaned);
  for (const letter of UNIT_1_LETTERS) {
    if (letter.exampleWord.plainWord === plainTarget) {
      return letter.exampleWord.syllables;
    }
    const foundPractice = letter.practiceWords.find((w) => w.plainWord === plainTarget);
    if (foundPractice) {
      return foundPractice.syllables;
    }
  }

  const chars = Array.from(cleaned);
  const units: string[] = [];
  for (const ch of chars) {
    if (HARAKAT_MARKS.has(ch) && units.length > 0) {
      units[units.length - 1] = `${units[units.length - 1]}${ch}`;
    } else {
      units.push(ch);
    }
  }

  const syllables: string[] = [];
  for (let i = 0; i < units.length; i++) {
    const cur = units[i]!;
    const next = units[i + 1];
    if (
      next &&
      (next.includes("ْ") || (MADD_CHARS.has(stripArabicDiacritics(next)) && !next.match(/[ًٌٍَُِ]/)))
    ) {
      syllables.push(`${cur}${next}`);
      i += 1;
    } else {
      syllables.push(cur);
    }
  }
  return syllables;
}

function formatLetterReply(letter: ArabicLetterData): AssistantReply {
  const similarInUnit1 = getSimilarLettersFor(letter.id)
    .filter((l) => l.id !== letter.id && UNIT_1_LETTERS.some((u) => u.id === l.id))
    .map((l) => l.symbol)
    .join("، ");

  const text = [
    `حرف ${letter.name} (${letter.symbol}) — ضمن الوحدة الأولى «أسرتي»:`,
    `• أشكاله: منفصل (${letter.forms.isolated})، أول الكلمة (${letter.forms.initial})، وسط الكلمة (${letter.forms.medial})، آخر الكلمة (${letter.forms.final}).`,
    `• بالحركات: ${letter.harakat.fatha} (فتحة)، ${letter.harakat.damma} (ضمة)، ${letter.harakat.kasra} (كسرة)، ${letter.harakat.sukun} (سكون).`,
    `• بالمدود: ${letter.madd.alif} – ${letter.madd.waw} – ${letter.madd.ya}.`,
    `• مثال تدريبي عام: «${letter.exampleWord.word}» (${letter.exampleWord.syllables.join(" + ")}).`,
    similarInUnit1 ? `• حروف قريبة داخل الوحدة الأولى: ${similarInUnit1}.` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    text,
    action: {
      label: `افتح صفحة حرف ${letter.name}`,
      to: "/letters",
      search: { letter: letter.id },
    },
  };
}

function findUnit1LetterInQuery(query: string): ArabicLetterData | undefined {
  const trimmed = query.trim();
  const direct = findArabicLetter(trimmed);
  if (direct && UNIT_1_LETTERS.some((l) => l.id === direct.id)) return direct;

  const afterWord = trimmed.match(/حرف\s+([^\s؟،.!]+)/);
  if (afterWord?.[1]) {
    const matched = findArabicLetter(afterWord[1]);
    if (matched && UNIT_1_LETTERS.some((l) => l.id === matched.id)) return matched;
  }

  for (const letter of UNIT_1_LETTERS) {
    const shortName = letter.name.replace(/^ال/, "");
    if (
      trimmed.includes(letter.name) ||
      new RegExp(`(^|\\s)${shortName}(\\s|$)`).test(trimmed) ||
      new RegExp(`(^|\\s)${letter.symbol}(\\s|$)`).test(trimmed)
    ) {
      return letter;
    }
  }
  return undefined;
}

export function generateNoorReply(input: string): AssistantReply {
  const q = input.trim();
  if (!q) {
    return {
      text: "اكتب لي سؤالًا عن حروف الوحدة الأولى «أسرتي» (ا، و، ي، ب، م) أو اطلب تحليل كلمة إلى مقاطع!",
    };
  }

  // 1. Word syllable breakdown request ("حلل كلمة ..." or "مقاطع ...")
  const analyzeMatch = q.match(/(?:حل[ّ]?ل|اقر[أا]|مقاطع)(?:\s+كلمة)?\s+([\u0621-\u065F\u0670]+)/);
  if (analyzeMatch?.[1]) {
    const word = analyzeMatch[1];
    const segments = breakArabicWordToSegments(word);
    return {
      text: `تحليل كلمة «${word}» إلى مقاطع/وحدات صوتية (${toArabicDigits(segments.length)}):\n${segments.join("  +  ")}\nيمكنك التدرّب أكثر في لعبة تركيب المقاطع!`,
      action: {
        label: "جرّب لعبة تركيب المقاطع",
        to: "/games",
        search: { game: "build_syllables" },
      },
    };
  }

  // 2. Unit 1 textbook TOC inquiry
  if (
    q.includes("وحد") ||
    q.includes("كتاب") ||
    q.includes("منهج") ||
    q.includes("فهرس") ||
    q.includes("أسرتي") ||
    q.includes("دروس")
  ) {
    const unit1 = curriculumUnits[0];
    if (unit1) {
      const lines = unit1.items
        .map(
          (item) =>
            `• ${item.label ? `${item.label}: ` : ""}${item.title} (ص ${toArabicDigits(item.page)})`,
        )
        .join("\n");
      return {
        text: `الوحدة المعتمدة في هذه النسخة هي الوحدة الأولى «${unit1.title}» (${toArabicDigits(unit1.items.length)} عناصر من فهرس كتاب «العربية لغتي – الصف الأول – الفصل الأول»):\n${lines}\n\nملاحظة: نصوص الكتاب وأنشطته الرسمية بانتظار رفع صفحات PDF الأصلية ومراجعتها.`,
        action: { label: "اعرض دروس الوحدة الأولى", to: "/lessons" },
      };
    }
  }

  // 3. Harakat / Madd / Sukun guide (Unit 1 core skills)
  if (
    q.includes("حركات") ||
    q.includes("فتح") ||
    q.includes("ضم") ||
    q.includes("كسر") ||
    q.includes("سكون") ||
    q.includes("مد")
  ) {
    return {
      text: "في الوحدة الأولى «أسرتي» نتعلّم:\n• الحركات والسكون: الفتحة (ـَ)، الضمة (ـُ)، الكسرة (ـِ)، والسكون (ـْ).\n• حروف المد الثلاثة: الألف (ا / ى)، الواو (و)، الياء (ي) — مثل: بَا، بُو، بِي!",
      action: { label: "تدرّب في استوديو الوحدة الأولى", to: "/letters" },
    };
  }

  // 4. Games recommendation
  if (q.includes("لعب") || q.includes("ألعب") || q.includes("تدريب")) {
    return {
      text: "لدينا ٨ ألعاب تفاعلية مخصّصة لحروف الوحدة الأولى «أسرتي» (ا، و، ي، ب، م) والمدود والحركات!",
      action: { label: "انتقل إلى ألعاب الوحدة الأولى", to: "/games" },
    };
  }

  // 5. Unit 1 specific letter lookup
  const matchedUnit1 = findUnit1LetterInQuery(q);
  if (matchedUnit1) {
    return formatLetterReply(matchedUnit1);
  }

  // 6. Mentioning a letter outside Unit 1
  if (q.includes("حرف")) {
    return {
      text: "تركّز هذه النسخة النهائية على الوحدة الأولى «أسرتي» فقط، وحروفها هي: الألف (ا / ى)، الواو (و)، الياء (ي)، الباء (ب)، والميم (م). اسألني عن أيٍّ منها!",
      action: { label: "افتح حروف الوحدة الأولى", to: "/letters" },
    };
  }

  // 7. Default helpful prompt
  return {
    text: "أهلًا بك يا صديقي! أنا نور (نسخة الوحدة الأولى «أسرتي»). جرّب أن تسألني:\n• أخبرني عن حرف الباء\n• أخبرني عن حرف الميم\n• اعرض دروس الوحدة الأولى أسرتي\n• حلّل كلمة بَابَا\n• اشرح الحركات والمدود",
    action: { label: "افتح استوديو الوحدة الأولى", to: "/letters" },
  };
}
