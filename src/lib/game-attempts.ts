/*
 * Temporary local client store mimicking `game_attempts` for Phase 1 testing.
 * Results are stored ONLY in browser localStorage and are NOT synced to Supabase
 * or converted into official stars until the `game_attempts` migration is approved.
 */

export type GameType =
  | "letter_picture"
  | "listen_pick_letter"
  | "drag_order_word"
  | "missing_letter"
  | "similar_letters"
  | "word_picture"
  | "build_syllables"
  | "read_comprehension";

export interface GameAttemptRecord {
  id: string;
  game_type: GameType;
  game_title: string;
  score: number;
  max_score: number;
  duration_seconds: number;
  letter_focus: string | null;
  played_at: string;
  storage_mode: "local_temporary";
}

export interface GameDefinition {
  id: GameType;
  title: string;
  description: string;
  skillFocus: string;
}

export const GAME_DEFINITIONS: readonly GameDefinition[] = [
  {
    id: "letter_picture",
    title: "مطابقة الحروف بالصور",
    description: "استمع إلى الحرف واختر الصورة التي تبدأ به.",
    skillFocus: "ربط الحرف بالصورة",
  },
  {
    id: "listen_pick_letter",
    title: "الاستماع واختيار الحرف",
    description: "استمع إلى صوت الحرف جيدًا ثم اختر البطاقة الصحيحة.",
    skillFocus: "التمييز السمعي",
  },
  {
    id: "drag_order_word",
    title: "سحب الحروف وترتيب الكلمات",
    description: "اسحب الحروف أو اضغط عليها بالترتيب لتكوين الكلمة.",
    skillFocus: "تركيب الكلمات",
  },
  {
    id: "missing_letter",
    title: "إكمال الحرف الناقص",
    description: "اختر الشكل الصحيح للحرف الناقص في أول الكلمة أو وسطها أو آخرها.",
    skillFocus: "أشكال الحروف",
  },
  {
    id: "similar_letters",
    title: "تمييز الحروف المتشابهة",
    description: "فرّق بين الحروف المتشابهة في الشكل أو النقاط مثل (ب ت ث) و(ج ح خ).",
    skillFocus: "دقة الملاحظة",
  },
  {
    id: "word_picture",
    title: "مطابقة الكلمات بالصور",
    description: "اقرأ الكلمة واستمع إليها ثم اختر الرسم المناسب لها.",
    skillFocus: "قراءة الكلمات",
  },
  {
    id: "build_syllables",
    title: "تركيب المقاطع الصوتية",
    description: "رتّب المقاطع الملوّنة معًا لتكوّن كلمة كاملة.",
    skillFocus: "المقاطع الصوتية",
  },
  {
    id: "read_comprehension",
    title: "قراءة الكلمات والإجابة عن الأسئلة",
    description: "اقرأ الجملة القصيرة وأجب عن سؤال الفهم مع نور.",
    skillFocus: "فهم المقروء",
  },
];

export const GAME_STORAGE_DISCLAIMER =
  "تُحفظ نتائج هذه الألعاب مؤقتًا في متصفحك للتجربة فقط (local game_attempts)، ولا تُرسل إلى Supabase ولا تمنح نجومًا رسمية قبل اعتماد الجدول وترحيله.";

const STORAGE_KEY = "noor_temp_game_attempts_v1";
const MAX_RECORDS = 40;

function readStorage(): GameAttemptRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is GameAttemptRecord =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as GameAttemptRecord).id === "string" &&
        typeof (item as GameAttemptRecord).game_type === "string" &&
        typeof (item as GameAttemptRecord).score === "number" &&
        typeof (item as GameAttemptRecord).max_score === "number",
    );
  } catch {
    return [];
  }
}

function writeStorage(records: GameAttemptRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, MAX_RECORDS)));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function getGameAttempts(): GameAttemptRecord[] {
  return readStorage();
}

export function recordGameAttempt(input: {
  game_type: GameType;
  score: number;
  max_score: number;
  duration_seconds: number;
  letter_focus?: string | null | undefined;
}): GameAttemptRecord {
  const def = GAME_DEFINITIONS.find((g) => g.id === input.game_type);
  const record: GameAttemptRecord = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    game_type: input.game_type,
    game_title: def?.title ?? input.game_type,
    score: Math.max(0, Math.min(input.max_score, Math.round(input.score))),
    max_score: Math.max(1, Math.round(input.max_score)),
    duration_seconds: Math.max(1, Math.round(input.duration_seconds)),
    letter_focus: input.letter_focus ?? null,
    played_at: new Date().toISOString(),
    storage_mode: "local_temporary",
  };
  const next = [record, ...readStorage()];
  writeStorage(next);
  return record;
}

export function clearGameAttempts(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore errors
  }
}

export function bestScoreByGame(
  records: GameAttemptRecord[],
): Partial<Record<GameType, GameAttemptRecord>> {
  const map: Partial<Record<GameType, GameAttemptRecord>> = {};
  for (const r of records) {
    const existing = map[r.game_type];
    if (!existing || r.score / r.max_score > existing.score / existing.max_score) {
      map[r.game_type] = r;
    }
  }
  return map;
}
