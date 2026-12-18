import type { NoorState } from "@/lib/noor-states";

/*
 * Unified Arabic pronunciation, 16-state Noor reaction sound synthesizer,
 * and persistent audio preference manager.
 * - Prefers recorded audio files when an `audioUrl` is supplied.
 * - Falls back to browser Web Speech API (`speechSynthesis`) for Arabic TTS.
 * - Transparently reports detected Arabic voices without falsely claiming
 *   a voice is female when the browser does not expose gender metadata.
 * - Never uses SpeechRecognition to evaluate or grade a child's pronunciation.
 */

export const SPEECH_EVALUATION_NOTE =
  "النطق الصوتي للاستماع والتدريب فقط، ولا يُستخدم لتقييم نطق الطفل.";

export const VOICE_TEST_SENTENCES: readonly string[] = [
  "مرحبًا يا بطل! أنا نور، وسأساعدك اليوم على تعلم حرف الباء.",
  "أحسنت! إجابتك صحيحة، أنا فخورة بك.",
  "لا بأس، حاول مرة أخرى. لنكتشف الإجابة معًا.",
  "استمع جيدًا إلى صوت الحرف، ثم حاول أن تنطقه.",
  "هيا نكتب الحرف معًا خطوة خطوة.",
];

export const NOOR_REACTION_LABELS: Record<NoorState, string> = {
  idle: "نغمة همس هادئة",
  greeting: "جرس ترحيب مرح",
  happy: "رنّة فرح مبهجة",
  thinking: "نقرة تفكير فضولية",
  excited: "سلّم بريق متصاعد",
  surprised: "زقزقة دهشة لطيفة",
  encouraging: "نغمة دعم دافئة",
  incorrect: "نغمة محاولة لطيفة (غير محبطة)",
  hint: "جرس تلميح واضح",
  celebrate: "احتفال وتصفيق خفيف",
  reading: "حفيف صفحة هادئ",
  listening: "نغمة جاهزية للاستماع",
  speaking: "نبرة بداية الكلام",
  teaching: "جرس انتباه تعليمي",
  writing: "صوت قلم لطيف على الورق",
  goodbye: "لحن وداع حنون",
};

export interface ArabicVoiceInfo {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
  genderHint: "female-hint" | "unknown";
}

export type NoorNeuralVoice = "Kore" | "Zephyr";
export type NoorTtsEngine = "auto" | "neural" | "browser";
export type NeuralTtsStatus = "unknown" | "ready" | "missing_key" | "error";

export interface AudioPreferences {
  volume: number; // 0..1
  muted: boolean;
  slowDefault: boolean;
  reactionsEnabled: boolean;
  preferredVoiceURI: string | null;
  ttsEngine: NoorTtsEngine;
  neuralVoice: NoorNeuralVoice;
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
  used: "recorded-audio" | "gemini-tts" | "web-speech" | "muted" | "deduped" | "unavailable";
  played: boolean;
  voiceName?: string | undefined;
  notice?: string | undefined;
}

const PREFS_STORAGE_KEY = "noor_audio_preferences_v1";
const DEFAULT_PREFS: AudioPreferences = {
  volume: 0.9,
  muted: false,
  slowDefault: false,
  reactionsEnabled: true,
  preferredVoiceURI: null,
  ttsEngine: "auto",
  neuralVoice: "Kore",
};

let activeAudioElement: HTMLAudioElement | null = null;
let activeAudioContext: AudioContext | null = null;
let cachedPrefs: AudioPreferences | null = null;
let currentSpeechState: SpeechState = { speaking: false, text: "", startedAt: 0 };
let currentNeuralStatus: { status: NeuralTtsStatus; message: string } = {
  status: "unknown",
  message: "",
};

const neuralAudioBlobCache = new Map<string, string>();
const speechListeners = new Set<(state: SpeechState) => void>();
const prefsListeners = new Set<(prefs: AudioPreferences) => void>();
const neuralStatusListeners = new Set<(s: { status: NeuralTtsStatus; message: string }) => void>();

function emitNeuralStatus(status: NeuralTtsStatus, message = ""): void {
  currentNeuralStatus = { status, message };
  neuralStatusListeners.forEach((listener) => listener(currentNeuralStatus));
}

export function getNeuralTtsStatus(): { status: NeuralTtsStatus; message: string } {
  return currentNeuralStatus;
}

export function subscribeNeuralTtsStatus(
  listener: (s: { status: NeuralTtsStatus; message: string }) => void,
): () => void {
  neuralStatusListeners.add(listener);
  return () => {
    neuralStatusListeners.delete(listener);
  };
}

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
      reactionsEnabled:
        typeof parsed.reactionsEnabled === "boolean"
          ? parsed.reactionsEnabled
          : DEFAULT_PREFS.reactionsEnabled,
      preferredVoiceURI:
        typeof parsed.preferredVoiceURI === "string" ? parsed.preferredVoiceURI : null,
      ttsEngine:
        parsed.ttsEngine === "neural" ||
        parsed.ttsEngine === "browser" ||
        parsed.ttsEngine === "auto"
          ? parsed.ttsEngine
          : DEFAULT_PREFS.ttsEngine,
      neuralVoice:
        parsed.neuralVoice === "Zephyr" || parsed.neuralVoice === "Kore"
          ? parsed.neuralVoice
          : DEFAULT_PREFS.neuralVoice,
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
    reactionsEnabled:
      patch.reactionsEnabled !== undefined
        ? Boolean(patch.reactionsEnabled)
        : current.reactionsEnabled,
    preferredVoiceURI:
      patch.preferredVoiceURI !== undefined ? patch.preferredVoiceURI : current.preferredVoiceURI,
    ttsEngine: patch.ttsEngine !== undefined ? patch.ttsEngine : current.ttsEngine,
    neuralVoice: patch.neuralVoice !== undefined ? patch.neuralVoice : current.neuralVoice,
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
  "rana",
  "samar",
  "reem",
  "female",
  "woman",
  "سلمى",
  "فاطمة",
  "ليلى",
  "نورة",
  "سنا",
  "أمل",
  "مريم",
];

function isFemaleHint(name: string): boolean {
  const lower = name.toLowerCase();
  return FEMALE_VOICE_HINTS.some((hint) => lower.includes(hint));
}

function scoreVoice(voice: SpeechSynthesisVoice, langOrder: string[]): number {
  const lang = voice.lang.toLowerCase();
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
  const femaleBonus = isFemaleHint(voice.name) ? 8 : 0;
  const naturalBonus = /natural|neural|online|enhanced|premium/i.test(voice.name) ? 6 : 0;
  const localBonus = voice.localService ? 1 : 0;
  return langScore + femaleBonus + naturalBonus + localBonus;
}

export function listArabicVoices(): ArabicVoiceInfo[] {
  if (!isSpeechSupported()) return [];
  const voices = window.speechSynthesis.getVoices();
  const preferredOrder = ["ar-JO", "ar-SA", "ar-LB", "ar-AE", "ar-EG", "ar"];
  return voices
    .filter((v) => v.lang.toLowerCase().startsWith("ar"))
    .sort((a, b) => scoreVoice(b, preferredOrder) - scoreVoice(a, preferredOrder))
    .map((v) => ({
      voiceURI: v.voiceURI,
      name: v.name,
      lang: v.lang,
      localService: v.localService,
      genderHint: isFemaleHint(v.name) ? "female-hint" : "unknown",
    }));
}

function pickArabicVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const preferredURI = getAudioPreferences().preferredVoiceURI;
  if (preferredURI) {
    const explicit = voices.find((v) => v.voiceURI === preferredURI);
    if (explicit) return explicit;
  }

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

  // Try server-side natural Arabic female TTS (Gemini 3.8 Flash Lite TTS) first when enabled
  let neuralNotice: string | undefined;
  const shouldTryNeural =
    typeof window !== "undefined" &&
    prefs.ttsEngine !== "browser" &&
    (prefs.ttsEngine === "neural" || currentNeuralStatus.status !== "missing_key");

  if (shouldTryNeural) {
    const isSlow = (options?.rate ?? (prefs.slowDefault ? 0.68 : 0.88)) < 0.78;
    const cacheKey = `${prefs.neuralVoice}|${isSlow ? "slow" : "normal"}|${clean}`;
    let blobUrl = neuralAudioBlobCache.get(cacheKey);

    if (!blobUrl) {
      try {
        const { synthesizeNoorSpeech } = await import("@/lib/noor-tts.functions");
        const result = await synthesizeNoorSpeech({
          data: { text: clean, voice: prefs.neuralVoice, slow: isSlow },
        });
        if (result.ok) {
          const byteChars = window.atob(result.audioBase64);
          const bytes = new Uint8Array(byteChars.length);
          for (let i = 0; i < byteChars.length; i++) {
            bytes[i] = byteChars.charCodeAt(i);
          }
          const blob = new Blob([bytes], { type: result.mimeType || "audio/wav" });
          blobUrl = URL.createObjectURL(blob);
          neuralAudioBlobCache.set(cacheKey, blobUrl);
          emitNeuralStatus("ready", "");
        } else {
          neuralNotice = result.message;
          emitNeuralStatus(
            result.reason === "missing_key" ? "missing_key" : "error",
            result.message,
          );
        }
      } catch {
        neuralNotice = "تعذّر الوصول لخدمة الصوت الطبيعي مؤقتًا، تم التبديل إلى صوت المتصفح.";
        emitNeuralStatus("error", neuralNotice);
      }
    }

    if (blobUrl) {
      const playedNeural = await tryPlayRecordedAudio(blobUrl, clean, prefs.volume, {
        onStart: options?.onStart,
        onEnd: options?.onEnd,
      });
      if (playedNeural) {
        return {
          used: "gemini-tts",
          played: true,
          voiceName:
            prefs.neuralVoice === "Kore"
              ? "نور — صوت معلمة عربية طبيعي (Kore)"
              : "نور — صوت أنثوي لطيف طبيعي (Zephyr)",
        };
      }
    }
  }

  if (!isSpeechSupported()) {
    options?.onError?.(neuralNotice ?? "المتصفح الحالي لا يدعم النطق الصوتي التلقائي.");
    options?.onEnd?.();
    return { used: "unavailable", played: false, notice: neuralNotice };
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
      utterance.rate = options?.rate ?? (prefs.slowDefault ? 0.68 : 0.88);
      utterance.pitch = options?.pitch ?? 1.04;
      utterance.volume = prefs.volume;

      let settled = false;
      const finish = (played: boolean) => {
        if (settled) return;
        settled = true;
        if (currentSpeechState.text === clean) {
          emitSpeechState({ speaking: false, text: "", startedAt: 0 });
        }
        options?.onEnd?.();
        resolve({ used: "web-speech", played, voiceName: voice?.name });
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
      window.setTimeout(() => finish(true), Math.min(9000, Math.max(2400, clean.length * 145)));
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

interface ToneSpec {
  freq: number;
  freqEnd?: number;
  delay: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
}

function playNotes(notes: readonly ToneSpec[]): void {
  const prefs = getAudioPreferences();
  if (prefs.muted || prefs.volume <= 0.01) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const n of notes) {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = n.type ?? "sine";
      osc.frequency.setValueAtTime(n.freq, now + n.delay);
      if (n.freqEnd !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(40, n.freqEnd),
          now + n.delay + n.duration,
        );
      }
      const peak = Math.max(0.006, (n.gain ?? 0.08) * prefs.volume);
      gain.gain.setValueAtTime(0.001, now + n.delay);
      gain.gain.exponentialRampToValueAtTime(peak, now + n.delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.delay + n.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.delay);
      osc.stop(now + n.delay + n.duration + 0.03);
    } catch {
      // Ignore audio errors when autoplay policy blocks tone
    }
  }
}

function playSoftNoiseBurst(
  delay: number,
  duration: number,
  filterFreq: number,
  q: number,
  level: number,
): void {
  const prefs = getAudioPreferences();
  if (prefs.muted || prefs.volume <= 0.01) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const sampleCount = Math.max(128, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      channel[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterFreq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    const peak = Math.max(0.005, level * prefs.volume);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
    source.stop(now + duration + 0.02);
  } catch {
    // Ignore unsupported buffer creation in restricted browsers
  }
}

/** Play a gentle, distinct reaction sound tailored to each of Noor's 16 official states. */
export function playNoorReactionSound(state: NoorState, force = false): void {
  const prefs = getAudioPreferences();
  if (prefs.muted || prefs.volume <= 0.01) return;
  if (!force && !prefs.reactionsEnabled) return;

  switch (state) {
    case "idle":
      playNotes([
        { freq: 440, freqEnd: 493.88, delay: 0, duration: 0.22, type: "sine", gain: 0.035 },
      ]);
      break;
    case "greeting":
      playNotes([
        { freq: 523.25, delay: 0, duration: 0.14, type: "triangle", gain: 0.075 },
        { freq: 659.25, delay: 0.1, duration: 0.14, type: "triangle", gain: 0.08 },
        { freq: 783.99, delay: 0.2, duration: 0.24, type: "sine", gain: 0.075 },
      ]);
      break;
    case "happy":
      playNotes([
        { freq: 523.25, delay: 0, duration: 0.13, type: "triangle", gain: 0.08 },
        { freq: 659.25, delay: 0.08, duration: 0.13, type: "triangle", gain: 0.085 },
        { freq: 1046.5, delay: 0.17, duration: 0.24, type: "sine", gain: 0.07 },
      ]);
      break;
    case "thinking":
      playNotes([
        { freq: 392, freqEnd: 440, delay: 0, duration: 0.11, type: "sine", gain: 0.06 },
        { freq: 493.88, freqEnd: 587.33, delay: 0.14, duration: 0.16, type: "sine", gain: 0.055 },
      ]);
      break;
    case "excited":
      playNotes([
        { freq: 587.33, delay: 0, duration: 0.08, type: "triangle", gain: 0.08 },
        { freq: 739.99, delay: 0.06, duration: 0.08, type: "triangle", gain: 0.08 },
        { freq: 880, delay: 0.12, duration: 0.08, type: "triangle", gain: 0.085 },
        { freq: 1174.66, delay: 0.18, duration: 0.22, type: "sine", gain: 0.08 },
      ]);
      break;
    case "surprised":
      playNotes([
        { freq: 420, freqEnd: 920, delay: 0, duration: 0.18, type: "sine", gain: 0.075 },
        { freq: 1046.5, delay: 0.18, duration: 0.12, type: "triangle", gain: 0.05 },
      ]);
      break;
    case "encouraging":
      playNotes([
        { freq: 440, delay: 0, duration: 0.15, type: "triangle", gain: 0.065 },
        { freq: 554.37, delay: 0.12, duration: 0.22, type: "sine", gain: 0.065 },
      ]);
      break;
    case "incorrect":
      playNotes([
        { freq: 330, freqEnd: 310, delay: 0, duration: 0.14, type: "sine", gain: 0.055 },
        { freq: 277.18, freqEnd: 261.63, delay: 0.12, duration: 0.2, type: "sine", gain: 0.05 },
      ]);
      break;
    case "hint":
      playNotes([
        { freq: 987.77, delay: 0, duration: 0.16, type: "sine", gain: 0.07 },
        { freq: 1318.51, delay: 0.09, duration: 0.26, type: "sine", gain: 0.065 },
      ]);
      break;
    case "celebrate":
      playNotes([
        { freq: 523.25, delay: 0, duration: 0.12, type: "triangle", gain: 0.085 },
        { freq: 659.25, delay: 0.09, duration: 0.12, type: "triangle", gain: 0.085 },
        { freq: 783.99, delay: 0.18, duration: 0.14, type: "triangle", gain: 0.09 },
        { freq: 1046.5, delay: 0.28, duration: 0.34, type: "triangle", gain: 0.095 },
      ]);
      // Soft rhythmic clap bursts matching Noor's celebration!
      playSoftNoiseBurst(0.18, 0.07, 1750, 2.2, 0.09);
      playSoftNoiseBurst(0.32, 0.07, 1900, 2.0, 0.09);
      playSoftNoiseBurst(0.46, 0.09, 1800, 2.2, 0.085);
      break;
    case "reading":
      playSoftNoiseBurst(0, 0.16, 1100, 1.2, 0.055);
      playNotes([{ freq: 587.33, delay: 0.1, duration: 0.18, type: "sine", gain: 0.045 }]);
      break;
    case "listening":
      playNotes([
        { freq: 659.25, delay: 0, duration: 0.1, type: "sine", gain: 0.05 },
        { freq: 880, delay: 0.1, duration: 0.16, type: "sine", gain: 0.05 },
      ]);
      break;
    case "speaking":
      playNotes([
        { freq: 523.25, freqEnd: 587.33, delay: 0, duration: 0.09, type: "sine", gain: 0.05 },
      ]);
      break;
    case "teaching":
      playNotes([
        { freq: 659.25, delay: 0, duration: 0.12, type: "triangle", gain: 0.06 },
        { freq: 783.99, delay: 0.11, duration: 0.18, type: "sine", gain: 0.055 },
      ]);
      break;
    case "writing":
      playSoftNoiseBurst(0, 0.08, 2800, 3.0, 0.045);
      playSoftNoiseBurst(0.12, 0.08, 3100, 3.2, 0.04);
      playNotes([{ freq: 739.99, delay: 0.18, duration: 0.14, type: "sine", gain: 0.035 }]);
      break;
    case "goodbye":
      playNotes([
        { freq: 783.99, delay: 0, duration: 0.14, type: "sine", gain: 0.065 },
        { freq: 659.25, delay: 0.13, duration: 0.15, type: "sine", gain: 0.06 },
        { freq: 523.25, delay: 0.27, duration: 0.28, type: "triangle", gain: 0.06 },
      ]);
      break;
  }
}

export function playSuccessTone(): void {
  playNoorReactionSound("happy");
}

export function playTryAgainTone(): void {
  playNoorReactionSound("incorrect");
}

export function playCelebrateTone(): void {
  playNoorReactionSound("celebrate");
}
