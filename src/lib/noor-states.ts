/*
 * Single source of truth for all 16 official Noor 3D character states.
 * Every state maps to a real educational interaction and clear Arabic cue.
 */

export type NoorState =
  | "idle"
  | "greeting"
  | "happy"
  | "thinking"
  | "excited"
  | "surprised"
  | "encouraging"
  | "incorrect"
  | "hint"
  | "celebrate"
  | "reading"
  | "listening"
  | "speaking"
  | "teaching"
  | "writing"
  | "goodbye";

export interface NoorStateSpec {
  id: NoorState;
  label: string;
  english: string;
  trigger: string;
  sampleSpeech: string;
}

export const NOOR_STATES: readonly NoorStateSpec[] = [
  {
    id: "idle",
    label: "انتظار هادئ",
    english: "Idle",
    trigger: "بين الأسئلة أو أثناء التصفح",
    sampleSpeech: "أنا هنا معك متى أردت أن نتعلّم!",
  },
  {
    id: "greeting",
    label: "ترحيب",
    english: "Greeting",
    trigger: "عند بداية الدرس أو اللعبة",
    sampleSpeech: "أهلًا يا صديقي! أنا نور، هيا نتعلّم القراءة معًا!",
  },
  {
    id: "happy",
    label: "فرح",
    english: "Happy",
    trigger: "عند إجابة صحيحة",
    sampleSpeech: "أحسنت يا بطل! إجابتك صحيحة وجميلة!",
  },
  {
    id: "thinking",
    label: "تفكير",
    english: "Thinking",
    trigger: "قبل اختيار الإجابة أو أثناء البحث",
    sampleSpeech: "هممم، لنفكّر بهدوء ونبحث عن الإجابة الصحيحة.",
  },
  {
    id: "excited",
    label: "متحمس",
    english: "Excited",
    trigger: "عند سلسلة إجابات صحيحة",
    sampleSpeech: "يا سلام! تقدّمك مذهل اليوم!",
  },
  {
    id: "surprised",
    label: "مفاجأ",
    english: "Surprised",
    trigger: "عند اكتشاف كلمة أو إنجاز جديد",
    sampleSpeech: "واو! اكتشفت كلمة جديدة بسرعة!",
  },
  {
    id: "encouraging",
    label: "تشجيع",
    english: "Encouraging",
    trigger: "لدعم الطفل على المتابعة",
    sampleSpeech: "أنت تقترب من الحل، حاول مرة أخرى بثقة!",
  },
  {
    id: "incorrect",
    label: "محاولة أخرى لطيفة",
    english: "Incorrect",
    trigger: "عند إجابة غير صحيحة دون إحباط",
    sampleSpeech: "محاولة لطيفة! لا بأس، سنتعلّمها معًا الآن.",
  },
  {
    id: "hint",
    label: "تلميح",
    english: "Hint",
    trigger: "عند تكرار الخطأ",
    sampleSpeech: "تلميح صغير: استمع جيدًا إلى أول صوت في الكلمة!",
  },
  {
    id: "celebrate",
    label: "احتفال وتصفيق",
    english: "Celebrate",
    trigger: "عند إنهاء الدرس أو اللعبة",
    sampleSpeech: "مبارك يا بطل! أنهيت التحدي بنجاح رائع!",
  },
  {
    id: "reading",
    label: "قراءة",
    english: "Reading",
    trigger: "أثناء قراءة الجمل والكتاب",
    sampleSpeech: "لنفتح الكتاب ونقرأ المقاطع الصوتية حرفًا حرفًا.",
  },
  {
    id: "listening",
    label: "استماع",
    english: "Listening",
    trigger: "عندما يسجّل الطفل صوته أو يسمع سؤالًا",
    sampleSpeech: "أستمع إليك باهتمام! انطق الكلمة بهدوء.",
  },
  {
    id: "speaking",
    label: "تحدّث",
    english: "Speaking",
    trigger: "أثناء نطق الحروف أو التعليمات",
    sampleSpeech: "استمع جيدًا إلى صوت الحرف مع الفتحة والضمة والكسرة.",
  },
  {
    id: "teaching",
    label: "تدريس",
    english: "Teaching",
    trigger: "أثناء شرح القاعدة أو الشكل",
    sampleSpeech: "انتبه لشكل الحرف في أول الكلمة ووسطها وآخرها.",
  },
  {
    id: "writing",
    label: "كتابة",
    english: "Writing",
    trigger: "أثناء تدريب الكتابة التفاعلي",
    sampleSpeech: "ابدأ الكتابة من اليمين إلى اليسار فوق الخط بهدوء.",
  },
  {
    id: "goodbye",
    label: "وداع",
    english: "Goodbye",
    trigger: "عند إنهاء الجلسة",
    sampleSpeech: "إلى اللقاء يا صديقي! أنتظر عودتك لنتعلّم المزيد.",
  },
];

export function getNoorStateSpec(id: NoorState): NoorStateSpec {
  return NOOR_STATES.find((s) => s.id === id) ?? NOOR_STATES[0]!;
}
