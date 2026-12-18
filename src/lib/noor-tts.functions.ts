import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const synthesizeInputSchema = z.object({
  text: z.string().trim().min(1).max(450),
  voice: z.enum(["Kore", "Zephyr"]).default("Kore"),
  slow: z.boolean().default(false),
});

export type NoorTtsResponse =
  | {
      ok: true;
      audioBase64: string;
      mimeType: string;
      voice: "Kore" | "Zephyr";
      cached: boolean;
    }
  | {
      ok: false;
      reason: "missing_key" | "invalid_key" | "quota" | "upstream";
      message: string;
    };

export const getNoorTtsAvailability = createServerFn({ method: "GET" }).handler(async () => {
  const { isGeminiTtsConfigured } = await import("./gemini.server");
  return { configured: isGeminiTtsConfigured() };
});

export const synthesizeNoorSpeech = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => synthesizeInputSchema.parse(raw))
  .handler(async ({ data }): Promise<NoorTtsResponse> => {
    const { generateNoorArabicWav } = await import("./gemini.server");
    return generateNoorArabicWav(data);
  });
