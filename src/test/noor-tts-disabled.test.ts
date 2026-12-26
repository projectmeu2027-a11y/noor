import { describe, expect, it, vi } from "vitest";
import { generateNoorArabicWav, isGeminiTtsConfigured } from "@/lib/gemini.server";

describe("MP3-only delivery keeps legacy external speech disabled", () => {
  it("refuses generation without making an external request, even with a configured key", async () => {
    vi.stubEnv("GEMINI_API_KEY", "synthetic-test-value");
    const outbound = vi.fn();
    vi.stubGlobal("fetch", outbound);
    try {
      expect(isGeminiTtsConfigured()).toBe(false);
      const result = await generateNoorArabicWav({ text: "مرحبا", voice: "Kore", slow: false });
      expect(result.ok).toBe(false);
      expect(outbound).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });
});
