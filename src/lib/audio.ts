/*
 * Unified Arabic pronunciation & gentle game feedback audio helpers.
 * - Prefers recorded audio files when an `audioUrl` is supplied.
 * - Falls back to browser Web Speech API (`speechSynthesis`) for Arabic TTS.
 * - Supports persistent volume, mute, slow-rate default, duplicate prevention,
 *   stop control, and global speaking-state subscription (for 3D Noor lip-sync).
 * - Never uses SpeechRecognition to evaluate or grade a child's pronunciation.
 */

export const SPEECH_EVALUATION_NOTE =
  "النطق الصوتي للاستماع والتدريب فقط، ولا يُستخدم لتقييم نطق الطفل.";

export interface AudioPreferences {
  volume: number; // 0..1
  muted: boolean;
  slowDefault: boolean;
}

export interface SpeechState {
  speaking: boolean;
  text: string;
  startedAt: number;
}

export interface SpeakOptions {
  /** Optional recorded audio path/URL for fixed words/letters when available. */
  audioUrl?: string | undefined;
  /** Speech rate (0.6 slow - 1.0 normal). Falls back to preference or 0.85. */
  rate?: number | undefined;
  pitch?: number | undefined;
  /** Restart even if the exact same text is already speaking. */
  force?: boolean | undefined;
  onStart?: (() => void) | undefined;
  onEnd?: (() => void) | undefined;
  onError?: ((reason: string) => void) | undefined;
}

export interface SpeechResult {
  used: "recorded-audio" | "web-speech" | "muted" | "deduped" | "unavailable";
  played: boolean;
}

const PREFS_STORAGE_KEY = "noor_audio_preferences_v1";
const DEFAULT_PREFS: AudioPreferences = { volume: 0.9, muted: false, slowDefault: false };

let activeAudioElement: HTMLAudioElement | null = null;
let activeAudioContext: AudioContext | null = null;
let cachedPrefs: AudioPreferences | null = null;
let currentSpeechState: SpeechState = { speaking: false, text: "", startedAt: 0 };

const speechListeners = new Set<(state: SpeechState) => void>();
const prefsListeners = new Set<(prefs: AudioPreferences) => void>();

function emitSpeechState(next: SpeechState): void {
  currentSpeechState = next;
  speechListeners.forEach((listener) => listener(next));
}

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_PREFS.volume;
  return Math.max(0, Math.min(1, value));
}

export function getAudioPreferences(): AudioPreferences {
  if (cachedPrefs) return cachedPrefs;
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) {
      cachedPrefs = DEFAULT_PREFS;
      return cachedPrefs;
    }
    const parsed = JSON.parse(raw) as Partial<AudioPreferences>;
    cachedPrefs = {
      volume: typeof parsed.volume === "number" ? clampVolume(parsed.volume) : DEFAULT_PREFS.volume,
      muted: Boolean(parsed.muted),
      slowDefault: Boolean(parsed.slowDefault),
    };
    return cachedPrefs;
  } catch {
    cachedPrefs = DEFAULT_PREFS;
    return cachedPrefs;
  }
}

export function updateAudioPreferences(patch: Partial<AudioPreferences>): AudioPreferences {
  const current = getAudioPreferences();
  const next: AudioPreferences = {
    volume: patch.volume !== undefined ? clampVolume(patch.volume) : current.volume,
    muted: patch.muted !== undefined ? Boolean(patch.muted) : current.muted,
    slowDefault: patch.slowDefault !== undefined ? Boolean(patch.slowDefault) : current.slowDefault,
  };
  cachedPrefs = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  if (activeAudioElement) {
    activeAudioElement.volume = next.muted ? 0 : next.volume;
  }
  if (next.muted) {
    stopSpeaking();
  }
  prefsListeners.forEach((listener) => listener(next));
  return next;
}

export function subscribeAudioPreferences(listener: (prefs: AudioPreferences) => void): () => void {
  prefsListeners.add(listener);
  return () => {
    prefsListeners.delete(listener);
  };
}

export function getSpeechState(): SpeechState {
  return currentSpeechState;
}

export function subscribeSpeechState(listener: (state: SpeechState) => void): () => void {
  speechListeners.add(listener);
  return () => {
    speechListeners.delete(listener);
  };
}

export function isSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

export function stopSpeaking(): void {
  if (activeAudioElement) {
    try {
      activeAudioElement.pause();
      activeAudioElement.currentTime = 0;
    } catch {
      // Ignore media cleanup issues
    }
    activeAudioElement = null;
  }
  if (isSpeechSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    }
  }
  if (currentSpeechState.speaking) {
    emitSpeechState({ speaking: false, text: "", startedAt: 0 });
  }
}

const FEMALE_VOICE_HINTS = [
  "salma",
  "zariyah",
  "fatima",
  "laila",
  "hoda",
  "maryam",
  "noura",
  "amina",
  "dana",
  "hana",
  "layla",
  "sana",
  "female",
  "woman",
  "سلمى",
  "فاطمة",
  "ليلى",
  "نورة",
];

function scoreVoice(voice: SpeechSynthesisVoice, langOrder: string[]): number {
  const lang = voice.lang.toLowerCase();
  const name = voice.name.toLowerCase();
  let langScore = 0;
  for (let i = 0; i < langOrder.length; i++) {
    const tag = langOrder[i]!.toLowerCase();
    if (lang === tag) {
      langScore = (langOrder.length - i) * 10;
      break;
    }
  }
  if (langScore === 0 && lang.startsWith("ar")) langScore = 5;
  if (langScore === 0) return -1;
  const femaleBonus = FEMALE_VOICE_HINTS.some((hint) => name.includes(hint)) ? 4 : 0;
  const localBonus = voice.localService ? 1 : 0;
  return langScore + femaleBonus + localBonus;
}

function pickArabicVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const preferredOrder = ["ar-JO", "ar-SA", "ar-LB", "ar-AE", "ar-EG", "ar"];
  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -1;
  for (const voice of voices) {
    const score = scoreVoice(voice, preferredOrder);
    if (score > bestScore) {
      best = voice;
      bestScore = score;
    }
  }
  return best;
}

function tryPlayRecordedAudio(
  audioUrl: string,
  cleanText: string,
  volume: number,
  options?: Pick<SpeakOptions, "onStart" | "onEnd">,
): Promise<boolean> {
  if (typeof window === "undefined" || typeof Audio === "undefined") {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    try {
      const audio = new Audio(audioUrl);
      audio.volume = volume;
      activeAudioElement = audio;
      audio.onended = () => {
        if (activeAudioElement === audio) activeAudioElement = null;
        emitSpeechState({ speaking: false, text: "", startedAt: 0 });
        options?.onEnd?.();
        resolve(true);
      };
      audio.onerror = () => {
        if (activeAudioElement === audio) activeAudioElement = null;
        resolve(false);
      };
      emitSpeechState({ speaking: true, text: cleanText, startedAt: Date.now() });
      options?.onStart?.();
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          if (activeAudioElement === audio) activeAudioElement = null;
          emitSpeechState({ speaking: false, text: "", startedAt: 0 });
          resolve(false);
        });
      }
    } catch {
      resolve(false);
    }
  });
}

export async function speakArabic(text: string, options?: SpeakOptions): Promise<SpeechResult> {
  const clean = text.trim();
  if (!clean) {
    options?.onEnd?.();
    return { used: "unavailable", played: false };
  }

  const prefs = getAudioPreferences();
  if (prefs.muted || prefs.volume <= 0.01) {
    options?.onEnd?.();
    return { used: "muted", played: false };
  }

  // Prevent accidentally restarting the exact same phrase while already playing
  if (!options?.force && currentSpeechState.speaking && currentSpeechState.text === clean) {
    return { used: "deduped", played: true };
  }

  stopSpeaking();

  if (options?.audioUrl) {
    const playedRecorded = await tryPlayRecordedAudio(options.audioUrl, clean, prefs.volume, {
      onStart: options.onStart,
      onEnd: options.onEnd,
    });
    if (playedRecorded) {
      return { used: "recorded-audio", played: true };
    }
  }

  if (!isSpeechSupported()) {
    options?.onError?.("المتصفح الحالي لا يدعم النطق الصوتي التلقائي.");
    options?.onEnd?.();
    return { used: "unavailable", played: false };
  }

  return new Promise((resolve) => {
    try {
      const utterance = new SpeechSynthesisUtterance(clean);
      const voice = pickArabicVoice();
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      } else {
        utterance.lang = "ar-JO";
      }
      utterance.rate = options?.rate ?? (prefs.slowDefault ? 0.68 : 0.85);
      utterance.pitch = options?.pitch ?? 1.06;
      utterance.volume = prefs.volume;

      let settled = false;
      const finish = (played: boolean) => {
        if (settled) return;
        settled = true;
        if (currentSpeechState.text === clean) {
          emitSpeechState({ speaking: false, text: "", startedAt: 0 });
        }
        options?.onEnd?.();
        resolve({ used: "web-speech", played });
      };

      utterance.onstart = () => {
        emitSpeechState({ speaking: true, text: clean, startedAt: Date.now() });
        options?.onStart?.();
      };
      utterance.onend = () => finish(true);
      utterance.onerror = () => {
        options?.onError?.("تعذّر تشغيل النطق في هذا المتصفح.");
        finish(false);
      };

      emitSpeechState({ speaking: true, text: clean, startedAt: Date.now() });
      options?.onStart?.();
      window.speechSynthesis.speak(utterance);

      // Safety timeout in browsers where onend occasionally fails to fire
      window.setTimeout(() => finish(true), Math.min(8000, Math.max(2200, clean.length * 140)));
    } catch {
      emitSpeechState({ speaking: false, text: "", startedAt: 0 });
      options?.onError?.("تعذّر تشغيل الصوت.");
      options?.onEnd?.();
      resolve({ used: "unavailable", played: false });
    }
  });
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!activeAudioContext) {
    try {
      activeAudioContext = new Ctx();
    } catch {
      return null;
    }
  }
  if (activeAudioContext.state === "suspended") {
    void activeAudioContext.resume().catch(() => {});
  }
  return activeAudioContext;
}

function playNotes(
  notes: readonly { freq: number; delay: number; duration: number; type?: OscillatorType }[],
): void {
  const prefs = getAudioPreferences();
  if (prefs.muted || prefs.volume <= 0.01) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const peak = Math.max(0.01, 0.08 * prefs.volume);
  for (const n of notes) {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = n.type ?? "sine";
      osc.frequency.setValueAtTime(n.freq, now + n.delay);
      gain.gain.setValueAtTime(0.001, now + n.delay);
      gain.gain.exponentialRampToValueAtTime(peak, now + n.delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.delay + n.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.delay);
      osc.stop(now + n.delay + n.duration + 0.02);
    } catch {
      // Ignore audio errors when autoplay policy blocks tone
    }
  }
}

export function playSuccessTone(): void {
  playNotes([
    { freq: 523.25, delay: 0, duration: 0.14, type: "triangle" },
    { freq: 659.25, delay: 0.09, duration: 0.2, type: "triangle" },
  ]);
}

export function playTryAgainTone(): void {
  playNotes([
    { freq: 330, delay: 0, duration: 0.14, type: "sine" },
    { freq: 277.18, delay: 0.11, duration: 0.18, type: "sine" },
  ]);
}

export function playCelebrateTone(): void {
  playNotes([
    { freq: 523.25, delay: 0, duration: 0.14, type: "triangle" },
    { freq: 659.25, delay: 0.1, duration: 0.14, type: "triangle" },
    { freq: 783.99, delay: 0.2, duration: 0.16, type: "triangle" },
    { freq: 1046.5, delay: 0.32, duration: 0.28, type: "triangle" },
  ]);
}
