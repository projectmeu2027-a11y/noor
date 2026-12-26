/** Legacy entry points remain available, but the current delivery is MP3-only. */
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

export function isGeminiTtsConfigured(): boolean {
  return false;
}

export async function generateNoorArabicWav(_params: {
  text: string;
  voice: NoorNeuralVoice;
  slow: boolean;
}): Promise<SynthesizeError> {
  return {
    ok: false,
    reason: "upstream",
    message: "توليد الصوت الآلي غير مفعّل؛ استخدم تسجيل MP3 المعتمد فقط.",
  };
}
