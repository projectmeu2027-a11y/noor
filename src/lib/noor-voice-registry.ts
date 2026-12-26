/*
 * Centralized Official Noor Voice Registry — Single Source of Truth.
 *
 * Every single audio clip registered here is extracted VERBATIM (zero pitch/speed/voice
 * alteration) from the user's sole approved master MP3 recording:
 *   public/assets/aistudio/ElevenLabs_2026-12-24T15_46_08_Naya_-_Expressive_Arabic__pvc_s50_sim75_v4_715db126.mp3
 *   (copied to public/audio/noor/welcome-full.mp3, duration: 10.19s, MP3 128kbps 44.1kHz mono).
 *
 * Strict integrity guarantees:
 * - Zero Web Speech API / browser voices.
 * - Zero Gemini TTS or external/paid TTS services.
 * - Zero fake/synthetic fallback voices.
 * - Unrecorded phrases are listed explicitly in `NOOR_MISSING_VOICE_SCRIPTS` as
 *   `awaiting_recording` and are NEVER mapped to a mismatched audio clip.
 * - Adding new recordings in the future only requires dropping the MP3 into
 *   `public/audio/noor/` and adding its entry to `NOOR_VOICE_CLIPS`.
 */

export type NoorVoiceClipId =
  "welcome_full" | "intro_noor" | "greeting_friends" | "unit1_topic" | "are_you_ready" | "lets_go";

export type NoorVoiceCategory =
  "welcome" | "intro" | "greeting" | "lesson" | "activity" | "transition";

export interface NoorVoiceClip {
  id: NoorVoiceClipId;
  category: NoorVoiceCategory;
  /** Exact Arabic words spoken inside this MP3 clip. */
  text: string;
  /** Public URL served from `public/audio/noor/`. */
  url: string;
  /** Exact start/end timestamps inside the master MP3 (seconds). */
  sourceStartSec: number;
  sourceEndSec: number;
  durationSec: number;
  /** Human-readable usage note showing where this exact clip fits truthfully. */
  intendedUse: string;
}

export const NOOR_OFFICIAL_VOICE_PROFILE = {
  id: "noor-official-mp3",
  label: "الصوت الرسمي الموحّد لشخصية نور (MP3)",
  sourceAttachment:
    "ElevenLabs_2026-12-24T15_46_08_Naya_-_Expressive_Arabic__pvc_s50_sim75_v4_715db126.mp3",
  masterUrl: "/audio/noor/welcome-full.mp3",
  legacyMasterUrl: "/audio/noor-unit1-welcome.mp3",
  durationSec: 10.19,
  format: "MP3 · 128 kbps · 44.1 kHz · Mono",
  allowBrowserSpeech: false,
  allowExternalTts: false,
  allowSyntheticFallback: false,
} as const;

export const NOOR_VOICE_CLIPS: Readonly<Record<NoorVoiceClipId, NoorVoiceClip>> = {
  welcome_full: {
    id: "welcome_full",
    category: "welcome",
    text: "مرحبًا يا أصدقائي، أنا نور، صديقتكم الصغيرة. اليوم سنتعلّم معًا عن أسرتنا الجميلة. هل أنتم مستعدون؟ هيا بنا!",
    url: "/audio/noor/welcome-full.mp3",
    sourceStartSec: 0,
    sourceEndSec: 10.19,
    durationSec: 10.19,
    intendedUse: "الترحيب الكامل بالوحدة الأولى «أسرتي» في الرئيسية ولوحة الطفل.",
  },
  intro_noor: {
    id: "intro_noor",
    category: "intro",
    text: "مرحبًا يا أصدقائي، أنا نور، صديقتكم الصغيرة.",
    url: "/audio/noor/intro-noor.mp3",
    sourceStartSec: 0,
    sourceEndSec: 4.05,
    durationSec: 4.1,
    intendedUse: "التعريف بشخصية نور في المساعدة نور ولوحة الطفل.",
  },
  greeting_friends: {
    id: "greeting_friends",
    category: "greeting",
    text: "مرحبًا يا أصدقائي،",
    url: "/audio/noor/greeting-friends.mp3",
    sourceStartSec: 0,
    sourceEndSec: 1.55,
    durationSec: 1.59,
    intendedUse: "تحية قصيرة عند فتح الصفحات أو الترحيب العام.",
  },
  unit1_topic: {
    id: "unit1_topic",
    category: "lesson",
    text: "اليوم سنتعلّم معًا عن أسرتنا الجميلة.",
    url: "/audio/noor/unit1-topic.mp3",
    sourceStartSec: 4.2,
    sourceEndSec: 7.42,
    durationSec: 3.27,
    intendedUse: "مقدمة موضوع الوحدة الأولى «أسرتي» في صفحة الدروس ورحلة التعلّم.",
  },
  are_you_ready: {
    id: "are_you_ready",
    category: "activity",
    text: "هل أنتم مستعدون؟",
    url: "/audio/noor/are-you-ready.mp3",
    sourceStartSec: 7.6,
    sourceEndSec: 9.06,
    durationSec: 1.49,
    intendedUse: "تهيئة الطفل قبل بدء الألعاب والاختبارات وتدريب الحروف.",
  },
  lets_go: {
    id: "lets_go",
    category: "transition",
    text: "هيا بنا!",
    url: "/audio/noor/lets-go.mp3",
    sourceStartSec: 9.22,
    sourceEndSec: 10.19,
    durationSec: 1.02,
    intendedUse: "الانتقال وبدء الدرس أو السؤال أو النشاط التالي.",
  },
};

export const NOOR_VOICE_CLIP_LIST: readonly NoorVoiceClip[] = Object.values(NOOR_VOICE_CLIPS);

const ALLOWED_OFFICIAL_URLS = new Set<string>([
  NOOR_OFFICIAL_VOICE_PROFILE.legacyMasterUrl,
  ...NOOR_VOICE_CLIP_LIST.map((clip) => clip.url),
]);

export function getNoorVoiceClip(id: NoorVoiceClipId): NoorVoiceClip {
  return NOOR_VOICE_CLIPS[id];
}

export function findNoorVoiceClipByUrl(url: string): NoorVoiceClip | undefined {
  if (url === NOOR_OFFICIAL_VOICE_PROFILE.legacyMasterUrl) {
    return NOOR_VOICE_CLIPS.welcome_full;
  }
  return NOOR_VOICE_CLIP_LIST.find((clip) => clip.url === url);
}

/** Rejects any audio URL that does not belong to Noor's single official MP3 identity. */
export function isOfficialNoorAudioUrl(url: string): boolean {
  return ALLOWED_OFFICIAL_URLS.has(url);
}

export interface MissingVoiceScript {
  id: string;
  category: string;
  text: string;
  whereUsed: string;
  suggestedFilename: string;
  status: "awaiting_recording";
}

/**
 * Scripts that appear visually as Noor's voice across the app but do NOT yet have
 * a matching recording in the single attached MP3. Must be recorded later using
 * the EXACT same official Noor voice — never replaced by browser/synthetic TTS.
 */
export const NOOR_MISSING_VOICE_SCRIPTS: readonly MissingVoiceScript[] = [
  {
    id: "feedback-correct-1",
    category: "تغذية راجعة (صحيح)",
    text: "أحسنت يا بطل! إجابتك صحيحة وجميلة!",
    whereUsed: "الألعاب، الاختبارات، تدريبات الحروف",
    suggestedFilename: "feedback-correct-1.mp3",
    status: "awaiting_recording",
  },
  {
    id: "feedback-excited-1",
    category: "تغذية راجعة (حماس)",
    text: "ممتاز! تقدّمك رائع اليوم!",
    whereUsed: "سلسلة إجابات صحيحة في الألعاب",
    suggestedFilename: "feedback-excited-1.mp3",
    status: "awaiting_recording",
  },
  {
    id: "feedback-incorrect-1",
    category: "تغذية راجعة (محاولة أخرى)",
    text: "محاولة لطيفة! لا بأس، لنجرّب معًا مرة أخرى.",
    whereUsed: "الألعاب، الاختبارات، تدريبات الحروف",
    suggestedFilename: "feedback-incorrect-1.mp3",
    status: "awaiting_recording",
  },
  {
    id: "feedback-hint-1",
    category: "تلميح لطيف",
    text: "تلميح صغير: ركّز على شكل الحرف وأول صوت في الكلمة!",
    whereUsed: "عند تكرار الخطأ في الألعاب",
    suggestedFilename: "feedback-hint-1.mp3",
    status: "awaiting_recording",
  },
  {
    id: "feedback-celebrate-1",
    category: "إنجاز ونجاح",
    text: "مبارك يا بطل! أنهيت التحدي بنجاح رائع!",
    whereUsed: "نهاية الجولة في الألعاب وإتمام الدروس والاختبارات",
    suggestedFilename: "feedback-celebrate-1.mp3",
    status: "awaiting_recording",
  },
  {
    id: "goodbye-1",
    category: "وداع",
    text: "إلى اللقاء يا صديقي! أنتظر عودتك لنتعلّم المزيد.",
    whereUsed: "الخروج من اللعبة أو إنهاء الجلسة",
    suggestedFilename: "goodbye-1.mp3",
    status: "awaiting_recording",
  },
  {
    id: "unit1-letters-audio",
    category: "حروف الوحدة الأولى",
    text: "نطق حروف الوحدة الأولى (ا/ى، و، ي، ب، م) مع الفتحة والضمة والكسرة والسكون والمدود.",
    whereUsed: "استوديو الحروف (/letters) ولعبة الاستماع",
    suggestedFilename: "letter-{id}-{form}.mp3",
    status: "awaiting_recording",
  },
  {
    id: "unit1-words-syllables",
    category: "الكلمات والمقاطع",
    text: "نطق الكلمات التدريبية والمقاطع الصوتية وجمل الفهم لحروف الوحدة الأولى.",
    whereUsed: "استوديو الحروف (/letters) والألعاب (/games)",
    suggestedFilename: "word-{id}.mp3",
    status: "awaiting_recording",
  },
  {
    id: "unit1-official-lessons",
    category: "دروس الوحدة الأولى الرسمية",
    text: "نصوص الاستماع والتحدث وأنشودة أسرتي بعد إرفاق صفحات كتاب PDF الأصلي.",
    whereUsed: "صفحة الدروس (/lessons/$lessonId)",
    suggestedFilename: "unit1-lesson-{order}.mp3",
    status: "awaiting_recording",
  },
  {
    id: "games-quiz-prompts",
    category: "تعليمات وأسئلة الألعاب والاختبارات",
    text: "قراءة تعليمات وأسئلة الألعاب الثماني وأسئلة الاختبارات الرسمية بصوت نور.",
    whereUsed: "الألعاب (/games) والاختبارات (/quizzes)",
    suggestedFilename: "prompt-{activity}-{id}.mp3",
    status: "awaiting_recording",
  },
  {
    id: "assistant-dynamic-replies",
    category: "ردود المساعدة نور",
    text: "قراءة الردود التعليمية وتحليل الكلمات داخل صفحة المساعدة نور.",
    whereUsed: "المساعدة نور (/assistant)",
    suggestedFilename: "assistant-{topic}.mp3",
    status: "awaiting_recording",
  },
];
