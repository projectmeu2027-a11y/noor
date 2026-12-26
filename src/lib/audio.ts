/*
 * Centralized Official Noor Voice Engine.
 *
 * All pages and components MUST play Noor's voice through this single module.
 * Strict guarantees:
 * - Only approved official Noor MP3 clips registered in `noor-voice-registry.ts` are playable.
 * - Zero Web Speech API / window.speechSynthesis usage.
 * - Zero Gemini TTS or any external/paid TTS API calls.
 * - Zero synthetic or fallback voices when a clip is unavailable or fails.
 * - Single active HTML5 <audio> instance to prevent overlapping playback.
 * - Live playback state drives synchronized 2D <Mascot /> talking animation.
 */

import type { NoorState } from "@/lib/noor-states";
import {
  findNoorVoiceClipByUrl,
  getNoorVoiceClip,
  isOfficialNoorAudioUrl,
  NOOR_OFFICIAL_VOICE_PROFILE,
  type NoorVoiceClipId,
} from "@/lib/noor-voice-registry";

export const NOOR_UNIT1_WELCOME_AUDIO_URL = NOOR_OFFICIAL_VOICE_PROFILE.masterUrl;

export const NOOR_UNIT1_WELCOME_TEXT = getNoorVoiceClip("welcome_full").text;

export const SPEECH_EVALUATION_NOTE =
  "الهوية الصوتية الوحيدة لنور مأخوذة من ملف MP3 الرسمي المرفق فقط. العبارات غير المسجّلة بعد تظهر نصيًا بوضوح دون أي صوت بديل أو آلي.";

export interface AudioPreferences {
  volume: number; // 0..1
  muted: boolean;
}

export interface PlaybackState {
  playing: boolean;
  audioUrl: string | null;
  clipId: NoorVoiceClipId | null;
  text: string | null;
  error: string | null;
}

export interface PlayAudioResult {
  played: boolean;
  used: "mp3" | "muted" | "unavailable" | "error";
  clipId?: NoorVoiceClipId;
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
  clipId: null,
  text: null,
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
  if (
    currentState.playing ||
    currentState.audioUrl !== null ||
    currentState.clipId !== null ||
    currentState.error !== null
  ) {
    emitState({ playing: false, audioUrl: null, clipId: null, text: null, error: null });
  }
}

/**
 * Plays a registered official Noor MP3 clip by URL.
 * Rejects any audio URL outside the official Noor voice registry.
 * Stops any previously playing clip before starting to prevent overlap.
 */
export async function playAudioFile(url: string): Promise<PlayAudioResult> {
  if (!isOfficialNoorAudioUrl(url)) {
    return {
      played: false,
      used: "unavailable",
      error: "تم رفض تشغيل ملف صوت غير مسجّل ضمن الهوية الصوتية الرسمية لنور.",
    };
  }
  if (typeof window === "undefined" || typeof Audio === "undefined") {
    return { played: false, used: "unavailable", error: "تشغيل الصوت غير مدعوم في هذه البيئة." };
  }
  const prefs = getAudioPreferences();
  if (prefs.muted || prefs.volume <= 0.01) {
    stopAudio();
    return { played: false, used: "muted" };
  }

  const clip = findNoorVoiceClipByUrl(url);
  stopAudio();

  try {
    const audio = new Audio(url);
    audio.volume = prefs.volume;
    audio.muted = false;
    activeAudio = audio;
    emitState({
      playing: true,
      audioUrl: url,
      clipId: clip?.id ?? null,
      text: clip?.text ?? null,
      error: null,
    });

    audio.onended = () => {
      if (activeAudio === audio) {
        activeAudio = null;
        emitState({ playing: false, audioUrl: null, clipId: null, text: null, error: null });
      }
    };
    audio.onerror = () => {
      if (activeAudio === audio) {
        activeAudio = null;
        emitState({
          playing: false,
          audioUrl: null,
          clipId: null,
          text: null,
          error: "تعذّر تشغيل تسجيل صوت نور الرسمي (MP3). تحقّق من توفر الملف وحاول مرة أخرى.",
        });
      }
    };

    await audio.play();
    return clip ? { played: true, used: "mp3", clipId: clip.id } : { played: true, used: "mp3" };
  } catch {
    if (activeAudio) {
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio = null;
    }
    const message = "تعذّر بدء تشغيل الصوت تلقائيًا. اضغط زر التشغيل للاستماع إلى نور.";
    emitState({ playing: false, audioUrl: null, clipId: null, text: null, error: message });
    return { played: false, used: "error", error: message };
  }
}

/** Primary centralized API: plays a registered official Noor clip by ID. */
export async function playNoorClip(clipId: NoorVoiceClipId): Promise<PlayAudioResult> {
  const clip = getNoorVoiceClip(clipId);
  return playAudioFile(clip.url);
}

/** Plays the complete approved Unit 1 («أسرتي») welcome recording. */
export async function playNoorUnit1Welcome(): Promise<PlayAudioResult> {
  return playNoorClip("welcome_full");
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
  options?: { audioUrl?: string | undefined; clipId?: NoorVoiceClipId | undefined },
): Promise<PlayAudioResult> {
  const prefs = getAudioPreferences();
  if (prefs.muted || prefs.volume <= 0.01) {
    return { played: false, used: "muted" };
  }
  if (options?.clipId) {
    return playNoorClip(options.clipId);
  }
  if (options?.audioUrl) {
    return playAudioFile(options.audioUrl);
  }
  return {
    played: false,
    used: "unavailable",
    error: "لا يوجد تسجيل رسمي بصوت نور لهذه العبارة بعد.",
  };
}

/** Synthetic reaction sounds are disabled; only the official MP3 voice is allowed. */
export function playNoorReactionSound(_state: NoorState): void {
  // No-op: only the approved official Noor MP3 voice is used.
}

export function playSuccessTone(): void {
  // No-op: synthetic Web Audio tones disabled.
}
