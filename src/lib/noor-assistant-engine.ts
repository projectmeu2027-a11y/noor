/*
 * Free, rule-based Arabic reading assistant grounded strictly in:
 * 1) `ARABIC_LETTERS` interactive mastery engine
 * 2) `curriculumUnits` 5-unit table of contents (respecting awaiting-source status)
 * Zero paid LLM API calls. Never invents textbook passages.
 */

import { toArabicDigits } from "@/lib/arabic";
import {
  ARABIC_LETTERS,
  findArabicLetter,
  getSimilarLettersFor,
  type ArabicLetterData,
} from "@/lib/arabic-letters";
import { curriculumUnits } from "@/lib/curriculum";

export interface AssistantActionLink {
  label: string;
  to: "/letters" | "/games" | "/lessons" | "/noor-preview";
  search?: Record<string, string>;
}

export interface AssistantReply {
  text: string;
  speakText: string;
  action?: AssistantActionLink | undefined;
}

const HARAKAT_MARKS = new Set(["َ", "ُ", "ِ", "ْ", "ّ", "ً", "ٌ", "ٍ"]);
const MADD_CHARS = new Set(["ا", "ى", "و", "ي"]);

export function stripArabicDiacritics(input: string): string {
  return input.replace(/[\u064B-\u065F\u0670]/g, "");
}

/**
 * Simple rule-based syllable/phonetic splitter for general Arabic words.
 * Looks up known engine words first for exact breakdown, then splits into phonetic segments.
 */
export function breakArabicWordToSegments(rawWord: string): string[] {
  const cleaned = rawWord.replace(/[^\u0621-\u065F\u0670]/g, "").trim();
  if (!cleaned) return [];

  const plainTarget = stripArabicDiacritics(cleaned);
  for (const letter of ARABIC_LETTERS) {
    if (letter.exampleWord.plainWord === plainTarget) {
      return letter.exampleWord.syllables;
    }
    const foundPractice = letter.practiceWords.find((w) => w.plainWord === plainTarget);
    if (foundPractice) {
      return foundPractice.syllables;
    }
  }

  // Fallback general rule-based Arabic grouping (consonant + optional haraka + following sukoon or madd)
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
  const similar = getSimilarLettersFor(letter.id)
    .filter((l) => l.id !== letter.id)
    .map((l) => l.symbol)
    .join("، ");

  const text = [
    `حرف ${letter.name} (${letter.symbol}):`,
    `• أشكاله: منفصل (${letter.forms.isolated})، أول الكلمة (${letter.forms.initial})، وسط الكلمة (${letter.forms.medial})، آخر الكلمة (${letter.forms.final}).`,
    `• بالحركات: ${letter.harakat.fatha} (فتحة)، ${letter.harakat.damma} (ضمة)، ${letter.harakat.kasra} (كسرة)، ${letter.harakat.sukun} (سكون).`,
    `• بالمدود: ${letter.madd.alif} – ${letter.madd.waw} – ${letter.madd.ya}.`,
    `• مثال تدريبي من المحرك: «${letter.exampleWord.word}» (${letter.exampleWord.syllables.join(" + ")}).`,
    similar ? `• حروف قريبة في الشكل: ${similar}.` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    text,
    speakText: `حرف ${letter.name}. بالفتحة ${letter.harakat.fatha}. بالضمة ${letter.harakat.damma}. بالكسرة ${letter.harakat.kasra}. مثل كلمة ${letter.exampleWord.word}.`,
    action: {
      label: `افتح صفحة حرف ${letter.name}`,
      to: "/letters",
      search: { letter: letter.id },
    },
  };
}

function findLetterInQuery(query: string): ArabicLetterData | undefined {
  const trimmed = query.trim();
  const direct = findArabicLetter(trimmed);
  if (direct) return direct;

  // Match single Arabic letter token or "حرف X"
  const afterWord = trimmed.match(/حرف\s+([^\s؟،.!]+)/);
  if (afterWord?.[1]) {
    const matched = findArabicLetter(afterWord[1]);
    if (matched) return matched;
  }

  for (const letter of ARABIC_LETTERS) {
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
      text: "اكتب لي اسم أي حرف أو كلمة عربية، وسأساعدك في قراءتها وتحليل مقاطعها الصوتية!",
      speakText: "اكتب لي اسم أي حرف أو كلمة عربية، وسأساعدك في قراءتها!",
    };
  }

  // 1. Word syllable breakdown request ("حلل كلمة ..." or "مقاطع ...")
  const analyzeMatch = q.match(/(?:حل[ّ]?ل|اقر[أا]|مقاطع)(?:\s+كلمة)?\s+([\u0621-\u065F\u0670]+)/);
  if (analyzeMatch?.[1]) {
    const word = analyzeMatch[1];
    const segments = breakArabicWordToSegments(word);
    return {
      text: `تحليل كلمة «${word}» إلى مقاطع/وحدات صوتية (${toArabicDigits(segments.length)}):\n${segments.join("  +  ")}\nيمكنك التدرّب أكثر في لعبة تركيب المقاطع!`,
      speakText: `كلمة ${word} تتكون من: ${segments.join("، ثم ")}`,
      action: {
        label: "جرّب لعبة تركيب المقاطع",
        to: "/games",
        search: { game: "build_syllables" },
      },
    };
  }

  // 2. Similar letters comparison ("الفرق بين ..." or "متشابه")
  if (q.includes("فرق") || q.includes("متشابه")) {
    const mentioned = ARABIC_LETTERS.filter(
      (l) => q.includes(l.name) || new RegExp(`(^|\\s)${l.symbol}(\\s|$|[؟،])`).test(q),
    );
    const first = mentioned[0];
    if (first) {
      const peers = getSimilarLettersFor(first.id);
      return {
        text: `تمييز الحروف المتشابهة (${peers.map((p) => p.symbol).join(" / ")}):\n${first.similarHint}`,
        speakText: first.similarHint,
        action: {
          label: "العب لعبة الحروف المتشابهة",
          to: "/games",
          search: { game: "similar_letters", letter: first.id },
        },
      };
    }
    return {
      text: "يمكنك التدرب على التفريق بين الحروف المتشابهة مثل (ب ت ث)، (ج ح خ)، (س ش)، (ص ض) في لعبة تمييز الحروف المتشابهة!",
      speakText: "يمكنك التدرب على التفريق بين الحروف المتشابهة في لعبة تمييز الحروف المتشابهة!",
      action: {
        label: "افتح لعبة الحروف المتشابهة",
        to: "/games",
        search: { game: "similar_letters" },
      },
    };
  }

  // 3. Textbook units / TOC inquiry
  if (q.includes("وحد") || q.includes("كتاب") || q.includes("منهج") || q.includes("فهرس")) {
    const unitLines = curriculumUnits
      .map(
        (u) =>
          `• الوحدة ${toArabicDigits(u.order)}: ${u.title} (${toArabicDigits(u.items.length)} عناصر، تبدأ صفحة ${toArabicDigits(u.firstPage)})`,
      )
      .join("\n");
    return {
      text: `فهرس كتاب «العربية لغتي – الصف الأول – الفصل الأول» يضم ${toArabicDigits(curriculumUnits.length)} وحدات:\n${unitLines}\n\nملاحظة: نصوص الكتاب وأنشطته الرسمية بانتظار رفع ملف PDF الأصلي ومراجعته.`,
      speakText: `يضم فهرس الكتاب خمس وحدات: أسرتي، أنا أحب وطني، أحب النظافة، رسومي المتحركة، ولعبتي المفضلة.`,
      action: { label: "اعرض صفحة الدروس والفهرس", to: "/lessons" },
    };
  }

  // 4. Harakat / Madd general guide
  if (
    q.includes("حركات") ||
    q.includes("فتح") ||
    q.includes("ضم") ||
    q.includes("كسر") ||
    q.includes("سكون") ||
    q.includes("مد")
  ) {
    return {
      text: "الحركات تمنح الحرف صوتًا قصيرًا: الفتحة (ـَ)، الضمة (ـُ)، الكسرة (ـِ)، والسكون (ـْ) يوقف الحرف.\nأما حروف المد الثلاثة (ا، و، ي) فتُطيل الصوت: بَا، بُو، بِي!",
      speakText: "الحركات صوت قصير: فتحة، ضمة، كسرة، وسكون. والمدود صوت طويل بالألف والواو والياء.",
      action: { label: "تدرّب في استوديو الحروف", to: "/letters" },
    };
  }

  // 5. Games recommendation
  if (q.includes("لعب") || q.includes("ألعب") || q.includes("تدريب")) {
    return {
      text: "لدينا ٨ ألعاب تعليمية ممتعة: مطابقة الحروف بالصور، الاستماع، ترتيب الكلمات، الحرف الناقص، الحروف المتشابهة، مطابقة الكلمات، تركيب المقاطع، وفهم المقروء!",
      speakText: "لدينا ثماني ألعاب تعليمية ممتعة في صفحة الألعاب!",
      action: { label: "انتقل إلى الألعاب الثماني", to: "/games" },
    };
  }

  // 6. Noor preview mention
  if (q.includes("شكل") || q.includes("شخصية") || q.includes("بومة")) {
    return {
      text: "يمكنك مشاهدة مقارنة حيّة بين شخصية نور الحالية والتصميم الجديد المقترح بالضغط على زر معاينة نور!",
      speakText: "يمكنك مشاهدة معاينة شخصية نور الجديدة من هنا.",
      action: { label: "معاينة شخصية نور", to: "/noor-preview" },
    };
  }

  // 7. Specific letter lookup
  const matchedLetter = findLetterInQuery(q);
  if (matchedLetter) {
    return formatLetterReply(matchedLetter);
  }

  // 8. Greeting / default helpful prompt
  return {
    text: "أهلًا بك يا صديقي! اسألني مثلًا:\n• أخبرني عن حرف الباء\n• حلّل كلمة تُفَّاحَة\n• ما الفرق بين الصاد والضاد؟\n• اعرض وحدات الكتاب الخمس",
    speakText: "أهلًا بك يا صديقي! اسألني عن أي حرف عربي أو اطلب مني تحليل كلمة إلى مقاطع صوتية.",
    action: { label: "افتح صفحة تعلّم الحروف", to: "/letters" },
  };
}
