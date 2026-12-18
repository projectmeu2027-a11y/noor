import { GoogleGenAI } from "@google/genai";

/*
 * Server-only Gemini Audio client (v1beta required for gemini-3.8-flash-lite-tts).
 * Never import this module from browser/client files.
 */

export type NoorNeuralVoice = "Kore" | "Zephyr";

export interface SynthesizeResult {
  ok: true;
  audioBase64: string;
  mimeType: string;
  voice: NoorNeuralVoice;
  cached: boolean;
}

export interface SynthesizeError {
  ok: false;
  reason: "missing_key" | "invalid_key" | "quota" | "upstream";
  message: string;
}

// Module-scope client reused across requests; created lazily only when key is present.
let cachedAudioClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

function getAudioClient(): GoogleGenAI | null {
  const apiKey = process.env["GEMINI_API_KEY"]?.trim();
  if (!apiKey) return null;
  if (!cachedAudioClient || cachedApiKey !== apiKey) {
    cachedAudioClient = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    cachedApiKey = apiKey;
  }
  return cachedAudioClient;
}

const MAX_CACHE_ENTRIES = 80;
const ttsCache = new Map<string, { audioBase64: string; mimeType: string }>();

function readCache(key: string): { audioBase64: string; mimeType: string } | undefined {
  const hit = ttsCache.get(key);
  if (!hit) return undefined;
  // Refresh LRU position
  ttsCache.delete(key);
  ttsCache.set(key, hit);
  return hit;
}

function writeCache(key: string, value: { audioBase64: string; mimeType: string }): void {
  if (ttsCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = ttsCache.keys().next().value;
    if (oldest !== undefined) ttsCache.delete(oldest);
  }
  ttsCache.set(key, value);
}

export function isGeminiTtsConfigured(): boolean {
  return Boolean(process.env["GEMINI_API_KEY"]?.trim());
}

export async function generateNoorArabicWav(params: {
  text: string;
  voice: NoorNeuralVoice;
  slow: boolean;
}): Promise<SynthesizeResult | SynthesizeError> {
  const audioAi = getAudioClient();
  if (!audioAi) {
    return {
      ok: false,
      reason: "missing_key",
      message:
        "مفتاح خدمة الصوت الطبيعي غير مضاف بعد في إعدادات الأسرار (Settings > Secrets)، لذلك يعمل الآن صوت المتصفح كبديل مؤقت.",
    };
  }

  const cleanText = params.text.trim();
  const cacheKey = `${params.voice}|${params.slow ? "slow" : "normal"}|${cleanText}`;
  const cached = readCache(cacheKey);
  if (cached) {
    return {
      ok: true,
      audioBase64: cached.audioBase64,
      mimeType: cached.mimeType,
      voice: params.voice,
      cached: true,
    };
  }

  const styleInstruction = params.slow
    ? "Warm, affectionate, fluent Arabic female primary school teacher speaking Modern Standard Arabic slowly and clearly for a 6-year-old child, with crisp letter articulation, gentle warmth, and natural pauses between phrases. Natural human cadence, not robotic."
    : "Warm, affectionate, fluent Arabic female primary school teacher speaking Modern Standard Arabic clearly for a 6-year-old child, with crisp pronunciation of Arabic letters and diacritics, friendly tone, and natural human pauses. Do not sound robotic or overly exaggerated.";

  try {
    const interaction = await audioAi.interactions.create({
      model: "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "text",
          text: cleanText,
          annotations: [
            {
              type: "speech_metadata",
              style: styleInstruction,
            },
          ],
        },
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [
          {
            language: "ar-JO",
            voice: params.voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      return {
        ok: false,
        reason: "upstream",
        message: "تعذّر توليد الصوت الطبيعي من الخادم هذه المرة. تم استخدام صوت المتصفح كبديل.",
      };
    }

    const mimeType = audio.mime_type || "audio/wav";
    writeCache(cacheKey, { audioBase64: audio.data, mimeType });
    return {
      ok: true,
      audioBase64: audio.data,
      mimeType,
      voice: params.voice,
      cached: false,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const upper = message.toUpperCase();
    if (
      upper.includes("API_KEY_INVALID") ||
      upper.includes("PERMISSION_DENIED") ||
      upper.includes("403")
    ) {
      return {
        ok: false,
        reason: "invalid_key",
        message: "تحقق من صلاحية المفتاح في Settings > Secrets لتشغيل الصوت النسائي الطبيعي.",
      };
    }
    if (upper.includes("RESOURCE_EXHAUSTED") || upper.includes("429")) {
      return {
        ok: false,
        reason: "quota",
        message: "تم تجاوز حد الاستخدام الحالي لخدمة الصوت الطبيعي مؤقتًا.",
      };
    }
    console.error("Noor TTS generation failed:", message);
    return {
      ok: false,
      reason: "upstream",
      message: "تعذّر الاتصال بخدمة الصوت الطبيعي الآن. تم تشغيل صوت المتصفح كبديل مؤقت.",
    };
  }
}
