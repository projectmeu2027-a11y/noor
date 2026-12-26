import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Mascot } from "@/components/noor/Mascot";
import {
  getPlaybackState,
  playAudioFile,
  playNoorClip,
  speakArabic,
  stopAudio,
  updateAudioPreferences,
} from "@/lib/audio";
import {
  findNoorVoiceClipByUrl,
  isOfficialNoorAudioUrl,
  NOOR_MISSING_VOICE_SCRIPTS,
  NOOR_OFFICIAL_VOICE_PROFILE,
  NOOR_VOICE_CLIP_LIST,
} from "@/lib/noor-voice-registry";

interface MockAudioInstance {
  src: string;
  volume: number;
  muted: boolean;
  currentTime: number;
  paused: boolean;
  onended: (() => void) | null;
  onerror: (() => void) | null;
  play: ReturnType<typeof vi.fn>;
  pause: ReturnType<typeof vi.fn>;
}

describe("unified official Noor voice system", () => {
  const createdAudios: MockAudioInstance[] = [];
  const originalAudio = globalThis.Audio;

  beforeEach(() => {
    createdAudios.length = 0;
    stopAudio();
    updateAudioPreferences({ volume: 0.9, muted: false });

    const FakeAudio = class {
      src: string;
      volume = 1;
      muted = false;
      currentTime = 0;
      paused = true;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      play = vi.fn().mockImplementation(async () => {
        this.paused = false;
      });
      pause = vi.fn().mockImplementation(() => {
        this.paused = true;
      });

      constructor(src: string) {
        this.src = src;
        createdAudios.push(this);
      }
    };

    vi.stubGlobal("Audio", FakeAudio);
  });

  afterEach(() => {
    stopAudio();
    vi.stubGlobal("Audio", originalAudio);
    vi.restoreAllMocks();
  });

  it("registers 6 verified official MP3 clips under /audio/noor/", () => {
    expect(NOOR_VOICE_CLIP_LIST).toHaveLength(6);
    for (const clip of NOOR_VOICE_CLIP_LIST) {
      expect(clip.url.startsWith("/audio/noor/")).toBe(true);
      expect(clip.url.endsWith(".mp3")).toBe(true);
      expect(clip.text.trim().length).toBeGreaterThan(0);
      expect(clip.durationSec).toBeGreaterThan(0);
      expect(isOfficialNoorAudioUrl(clip.url)).toBe(true);
      expect(findNoorVoiceClipByUrl(clip.url)?.id).toBe(clip.id);
    }
    expect(isOfficialNoorAudioUrl(NOOR_OFFICIAL_VOICE_PROFILE.legacyMasterUrl)).toBe(true);
    expect(findNoorVoiceClipByUrl(NOOR_OFFICIAL_VOICE_PROFILE.legacyMasterUrl)?.id).toBe(
      "welcome_full",
    );
  });

  it("rejects unregistered or external audio URLs strictly", async () => {
    const localFake = await playAudioFile("/audio/fake-voice.mp3");
    expect(localFake.played).toBe(false);
    expect(localFake.used).toBe("unavailable");

    const externalFake = await playAudioFile("https://example.com/other.mp3");
    expect(externalFake.played).toBe(false);
    expect(externalFake.used).toBe("unavailable");
    expect(createdAudios).toHaveLength(0);
  });

  it("never falls back to browser speechSynthesis for unrecorded phrases", async () => {
    const result = await speakArabic("عبارة بدون تسجيل رسمي");
    expect(result.played).toBe(false);
    expect(result.used).toBe("unavailable");
    expect(createdAudios).toHaveLength(0);
  });

  it("stops the previous official clip before playing the next to prevent overlap", async () => {
    const first = await playNoorClip("intro_noor");
    expect(first).toEqual({ played: true, used: "mp3", clipId: "intro_noor" });
    expect(createdAudios).toHaveLength(1);
    expect(getPlaybackState().playing).toBe(true);
    expect(getPlaybackState().clipId).toBe("intro_noor");

    const second = await playNoorClip("lets_go");
    expect(second).toEqual({ played: true, used: "mp3", clipId: "lets_go" });
    expect(createdAudios).toHaveLength(2);
    expect(createdAudios[0]?.pause).toHaveBeenCalledTimes(1);
    expect(createdAudios[0]?.paused).toBe(true);
    expect(getPlaybackState().clipId).toBe("lets_go");
    expect(getPlaybackState().audioUrl).toBe("/audio/noor/lets-go.mp3");
  });

  it("automatically syncs Mascot talking animation with active official voice playback", async () => {
    render(<Mascot />);
    const img = screen.getByRole("img", { name: /نور/ });
    expect(img).toHaveAttribute("data-speaking", "false");
    expect(img.className).not.toContain("animate-noor-talk");

    await act(async () => {
      await playNoorClip("unit1_topic");
    });
    expect(img).toHaveAttribute("data-speaking", "true");
    expect(img.className).toContain("animate-noor-talk");

    act(() => {
      stopAudio();
    });
    expect(img).toHaveAttribute("data-speaking", "false");
    expect(img.className).not.toContain("animate-noor-talk");
  });

  it("respects mute preference and stops active playback when muted", async () => {
    await playNoorClip("are_you_ready");
    expect(getPlaybackState().playing).toBe(true);

    updateAudioPreferences({ muted: true });
    expect(getPlaybackState().playing).toBe(false);
    expect(createdAudios[0]?.pause).toHaveBeenCalled();

    const mutedPlay = await playNoorClip("greeting_friends");
    expect(mutedPlay).toEqual({ played: false, used: "muted" });
    expect(createdAudios).toHaveLength(1);
  });

  it("lists remaining unrecorded scripts explicitly as awaiting_recording", () => {
    expect(NOOR_MISSING_VOICE_SCRIPTS.length).toBeGreaterThan(0);
    for (const item of NOOR_MISSING_VOICE_SCRIPTS) {
      expect(item.status).toBe("awaiting_recording");
      expect(item.text.trim().length).toBeGreaterThan(0);
      expect(item.suggestedFilename.endsWith(".mp3")).toBe(true);
    }
  });
});
