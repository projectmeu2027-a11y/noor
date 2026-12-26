/*
 * Audio engine for Noor (Unit 1 «أسرتي» — Final Academic Delivery).
 *
 * Uses real HTML5 <audio> playback for the approved MP3 file ONLY:
 * `/audio/noor-unit1-welcome.mp3`
 *
 * Strict guarantees:
 * - Zero Web Speech API / window.speechSynthesis usage.
 * - Zero Gemini TTS or any external/paid TTS API calls.
 * - Zero synthetic or fallback voices when a clip is unavailable or fails.
 * - Single active <audio> instance to prevent overlapping playback.
 * - Never attributes unrecorded text to the Unit 1 welcome MP3.
 */

import type { NoorState } from "@/lib/noor-states";

export const NOOR_UNIT1_WELCOME_AUDIO_URL = "/audio/noor-unit1-welcome.mp3";

export const NOOR_UNIT1_WELCOME_TEXT =
  "مرحبًا يا أصدقائي، أنا نور، صديقتكم الصغيرة. اليوم سنتعلّم معًا عن أسرتنا الجميلة. هل أنتم مستعدون؟ هيا بنا!";

export const SPEECH_EVALUATION_NOTE =
  "التسجيل الصوتي المعتمد حاليًا هو رسالة الترحيب بالوحدة الأولى «أسرتي» (MP3) فقط، ولا يُستخدم أي نطق آلي أو بديل للحروف والكلمات قبل إضافة تسجيلات MP3 مخصصة لها.";

export interface AudioPreferences {
  volume: number; // 0..1
  muted: boolean;
}

export interface PlaybackState {
  playing: boolean;
  audioUrl: string | null;
  error: string | null;
}

export interface PlayAudioResult {
  played: boolean;
  used: "mp3" | "muted" | "unavailable" | "error";
  error?: string;
}

const PREFS_STORAGE_KEY = "noor_audio_prefs_v2";
const DEFAULT_PREFS: AudioPreferences = {
  volume: 0.9,
  muted: false,
};

let activeAudio: HTMLAudioElement | null = null;
let cachedPrefs: AudioPreferences | null = null;
let currentState: PlaybackState = {
  playing: false,
  audioUrl: null,
  error: null,
};

const prefListeners = new Set<(prefs: AudioPreferences) => void>();
const stateListeners = new Set<(state: PlaybackState) => void>();

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_PREFS.volume;
  return Math.max(0, Math.min(1, value));
}

function readPrefsFromStorage(): AudioPreferences {
  if (typeof window === "undefined") return { ...DEFAULT_PREFS };
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<AudioPreferences>;
    return {
      volume: typeof parsed.volume === "number" ? clampVolume(parsed.volume) : DEFAULT_PREFS.volume,
      muted: typeof parsed.muted === "boolean" ? parsed.muted : DEFAULT_PREFS.muted,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function getAudioPreferences(): AudioPreferences {
  if (!cachedPrefs) cachedPrefs = readPrefsFromStorage();
  return { ...cachedPrefs };
}

export function updateAudioPreferences(patch: Partial<AudioPreferences>): AudioPreferences {
  const prev = getAudioPreferences();
  const next: AudioPreferences = {
    volume: patch.volume !== undefined ? clampVolume(patch.volume) : prev.volume,
    muted: patch.muted !== undefined ? patch.muted : prev.muted,
  };
  cachedPrefs = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }
  if (activeAudio) {
    activeAudio.volume = next.muted ? 0 : next.volume;
    activeAudio.muted = next.muted;
  }
  if (next.muted && activeAudio) {
    stopAudio();
  }
  prefListeners.forEach((listener) => listener({ ...next }));
  return { ...next };
}

export function subscribeAudioPreferences(listener: (prefs: AudioPreferences) => void): () => void {
  prefListeners.add(listener);
  return () => {
    prefListeners.delete(listener);
  };
}

function emitState(next: PlaybackState): void {
  currentState = next;
  stateListeners.forEach((listener) => listener({ ...next }));
}

export function getPlaybackState(): PlaybackState {
  return { ...currentState };
}

export function subscribePlaybackState(listener: (state: PlaybackState) => void): () => void {
  stateListeners.add(listener);
  return () => {
    stateListeners.delete(listener);
  };
}

export function stopAudio(): void {
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // Ignore media reset errors in non-browser environments
    }
    activeAudio.onended = null;
    activeAudio.onerror = null;
    activeAudio = null;
  }
  if (currentState.playing || currentState.audioUrl !== null || currentState.error !== null) {
    emitState({ playing: false, audioUrl: null, error: null });
  }
}

/** Plays a real MP3 file via HTML5 Audio. Never overlaps and never uses TTS fallback. */
export async function playAudioFile(url: string): Promise<PlayAudioResult> {
  if (typeof window === "undefined" || typeof Audio === "undefined") {
    return { played: false, used: "unavailable", error: "تشغيل الصوت غير مدعوم في هذه البيئة." };
  }
  const prefs = getAudioPreferences();
  if (prefs.muted || prefs.volume <= 0.01) {
    stopAudio();
    return { played: false, used: "muted" };
  }

  stopAudio();

  try {
    const audio = new Audio(url);
    audio.volume = prefs.volume;
    audio.muted = false;
    activeAudio = audio;
    emitState({ playing: true, audioUrl: url, error: null });

    audio.onended = () => {
      if (activeAudio === audio) {
        activeAudio = null;
        emitState({ playing: false, audioUrl: null, error: null });
      }
    };
    audio.onerror = () => {
      if (activeAudio === audio) {
        activeAudio = null;
        emitState({
          playing: false,
          audioUrl: null,
          error: "تعذّر تشغيل ملف الصوت MP3. تحقّق من توفر الملف وحاول مرة أخرى.",
        });
      }
    };

    await audio.play();
    return { played: true, used: "mp3" };
  } catch {
    if (activeAudio) {
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio = null;
    }
    const message = "تعذّر بدء تشغيل الصوت تلقائيًا. اضغط زر إعادة الاستماع لتشغيل الملف.";
    emitState({ playing: false, audioUrl: null, error: message });
    return { played: false, used: "error", error: message };
  }
}

/** Plays the approved Unit 1 («أسرتي») welcome recording ONLY. */
export async function playNoorUnit1Welcome(): Promise<PlayAudioResult> {
  return playAudioFile(NOOR_UNIT1_WELCOME_AUDIO_URL);
}

/*
 * Compatibility exports kept so existing components/tests compile cleanly without
 * introducing any browser TTS or synthesized audio.
 */
export const stopSpeaking = stopAudio;
export const getSpeechState = (): { speaking: boolean; engine: "mp3" | "none" } => ({
  speaking: currentState.playing,
  engine: currentState.playing ? "mp3" : "none",
});

export function subscribeSpeechState(
  listener: (state: { speaking: boolean; engine: "mp3" | "none" }) => void,
): () => void {
  return subscribePlaybackState((state) => {
    listener({ speaking: state.playing, engine: state.playing ? "mp3" : "none" });
  });
}

export async function speakArabic(
  _text: string,
  options?: { audioUrl?: string | undefined },
): Promise<PlayAudioResult> {
  const prefs = getAudioPreferences();
  if (prefs.muted || prefs.volume <= 0.01) {
    return { played: false, used: "muted" };
  }
  if (options?.audioUrl) {
    return playAudioFile(options.audioUrl);
  }
  return {
    played: false,
    used: "unavailable",
    error: "لا يوجد تسجيل MP3 مخصص لهذا العنصر حاليًا.",
  };
}

/** Synthetic reaction sounds are intentionally disabled in MP3-only academic delivery. */
export function playNoorReactionSound(_state: NoorState): void {
  // No-op: only the approved MP3 file is used for audio.
}

export function playSuccessTone(): void {
  // No-op: synthetic Web Audio tones disabled.
}
