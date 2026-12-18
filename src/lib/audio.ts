/*
 * Unified Arabic pronunciation & gentle game feedback audio helpers.
 * - Prefers recorded audio files when an `audioUrl` is supplied.
 * - Falls back to browser Web Speech API (`speechSynthesis`) for Arabic TTS.
 * - Never uses SpeechRecognition to evaluate or grade a child's pronunciation.
 */

export const SPEECH_EVALUATION_NOTE =
  "النطق الصوتي للاستماع والتدريب فقط، ولا يُستخدم لتقييم نطق الطفل.";

export interface SpeakOptions {
  /** Optional recorded audio path/URL for fixed words/letters when available. */
  audioUrl?: string | undefined;
  /** Speech rate (0.6 slow - 1.0 normal). Defaults to 0.85 for clarity with children. */
  rate?: number | undefined;
  pitch?: number | undefined;
  onStart?: (() => void) | undefined;
  onEnd?: (() => void) | undefined;
  onError?: ((reason: string) => void) | undefined;
}

export interface SpeechResult {
  used: "recorded-audio" | "web-speech" | "unavailable";
  played: boolean;
}

let activeAudioElement: HTMLAudioElement | null = null;
let activeAudioContext: AudioContext | null = null;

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
}

function pickArabicVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const preferredOrder = ["ar-JO", "ar-SA", "ar-LB", "ar-EG", "ar-AE", "ar"];
  for (const tag of preferredOrder) {
    const exact = voices.find((v) => v.lang.toLowerCase() === tag.toLowerCase());
    if (exact) return exact;
  }
  return voices.find((v) => v.lang.toLowerCase().startsWith("ar")) ?? null;
}

function tryPlayRecordedAudio(
  audioUrl: string,
  options?: Pick<SpeakOptions, "onStart" | "onEnd">,
): Promise<boolean> {
  if (typeof window === "undefined" || typeof Audio === "undefined") {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    try {
      const audio = new Audio(audioUrl);
      activeAudioElement = audio;
      audio.onended = () => {
        if (activeAudioElement === audio) activeAudioElement = null;
        options?.onEnd?.();
        resolve(true);
      };
      audio.onerror = () => {
        if (activeAudioElement === audio) activeAudioElement = null;
        resolve(false);
      };
      options?.onStart?.();
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          if (activeAudioElement === audio) activeAudioElement = null;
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

  stopSpeaking();

  if (options?.audioUrl) {
    const playedRecorded = await tryPlayRecordedAudio(options.audioUrl, {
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
      utterance.rate = options?.rate ?? 0.85;
      utterance.pitch = options?.pitch ?? 1.05;

      let settled = false;
      const finish = (played: boolean) => {
        if (settled) return;
        settled = true;
        options?.onEnd?.();
        resolve({ used: "web-speech", played });
      };

      utterance.onstart = () => options?.onStart?.();
      utterance.onend = () => finish(true);
      utterance.onerror = () => {
        options?.onError?.("تعذّر تشغيل النطق في هذا المتصفح.");
        finish(false);
      };

      options?.onStart?.();
      window.speechSynthesis.speak(utterance);

      // Safety timeout in browsers where onend occasionally fails to fire
      window.setTimeout(() => finish(true), Math.min(8000, Math.max(2200, clean.length * 140)));
    } catch {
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
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const n of notes) {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = n.type ?? "sine";
      osc.frequency.setValueAtTime(n.freq, now + n.delay);
      gain.gain.setValueAtTime(0.001, now + n.delay);
      gain.gain.exponentialRampToValueAtTime(0.08, now + n.delay + 0.02);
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
