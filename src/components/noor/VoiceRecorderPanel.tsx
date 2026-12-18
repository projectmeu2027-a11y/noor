import { useEffect, useRef, useState } from "react";
import { Mic, Play, Square, Trash2, Volume2 } from "lucide-react";

import { buttonStyles } from "@/components/noor/button-styles";
import { toArabicDigits } from "@/lib/arabic";
import { speakArabic } from "@/lib/audio";
import { cn } from "@/lib/utils";

const MAX_RECORD_SECONDS = 15;

export function VoiceRecorderPanel({
  modelText,
  modelLabel = "الكلمة",
}: {
  modelText: string;
  modelLabel?: string;
}) {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [playingOwn, setPlayingOwn] = useState(false);

  const supported =
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== "undefined";

  const cleanupStreamAndTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const clearRecording = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (recordingUrl) {
      URL.revokeObjectURL(recordingUrl);
      setRecordingUrl(null);
    }
    setPlayingOwn(false);
    setElapsed(0);
  };

  useEffect(() => {
    return () => {
      cleanupStreamAndTimer();
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore cleanup errors
        }
      }
      if (recordingUrl) URL.revokeObjectURL(recordingUrl);
      if (audioRef.current) audioRef.current.pause();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reset recording whenever the model word changes
  useEffect(() => {
    clearRecording();
    setErrorMessage(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelText]);

  async function startRecording() {
    setErrorMessage(null);
    if (!supported) {
      setErrorMessage("المتصفح الحالي لا يدعم تسجيل الصوت بالميكروفون.");
      return;
    }

    try {
      clearRecording();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        cleanupStreamAndTimer();
        setIsRecording(false);
        if (chunksRef.current.length > 0) {
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
          const nextUrl = URL.createObjectURL(blob);
          setRecordingUrl(nextUrl);
        }
      };

      recorder.start();
      setIsRecording(true);
      setElapsed(0);
      timerRef.current = window.setInterval(() => {
        setElapsed((prev) => {
          const next = prev + 1;
          if (next >= MAX_RECORD_SECONDS && recorderRef.current?.state === "recording") {
            recorderRef.current.stop();
          }
          return next;
        });
      }, 1000);
    } catch {
      cleanupStreamAndTimer();
      setIsRecording(false);
      setErrorMessage("لم نتمكن من فتح الميكروفون. تأكد من السماح بالإذن في المتصفح.");
    }
  }

  function stopRecording() {
    if (recorderRef.current && recorderRef.current.state === "recording") {
      recorderRef.current.stop();
    }
  }

  function playOwnRecording() {
    if (!recordingUrl) return;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    const audio = new Audio(recordingUrl);
    audioRef.current = audio;
    setPlayingOwn(true);
    audio.onended = () => setPlayingOwn(false);
    audio.onerror = () => {
      setPlayingOwn(false);
      setErrorMessage("تعذّر إعادة تشغيل التسجيل.");
    };
    void audio.play().catch(() => {
      setPlayingOwn(false);
      setErrorMessage("تعذّر إعادة تشغيل التسجيل.");
    });
  }

  return (
    <div className="rounded-3xl border border-border bg-secondary/35 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="flex items-center gap-2 font-display text-xl font-extrabold text-foreground">
            <Mic className="size-5 text-primary" aria-hidden="true" />
            سجّل صوتك وقارنه بالنموذج
          </h4>
          <p className="mt-1 text-sm text-muted-foreground">
            استمع لنطق {modelLabel} «{modelText}»، ثم سجّل صوتك وأعد سماعه للمقارنة الذاتية.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void speakArabic(modelText, { rate: 0.85 })}
          className={buttonStyles({ variant: "outline", size: "sm" })}
        >
          <Volume2 aria-hidden="true" />
          النطق النموذجي
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {!isRecording ? (
          <button
            type="button"
            onClick={() => void startRecording()}
            className={buttonStyles({ size: "md" })}
          >
            <Mic aria-hidden="true" />
            {recordingUrl ? "سجّل مرة أخرى" : "ابدأ التسجيل"}
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className={cn(buttonStyles({ variant: "gold", size: "md" }), "animate-pulse")}
          >
            <Square aria-hidden="true" />
            إيقاف ({toArabicDigits(elapsed)} / {toArabicDigits(MAX_RECORD_SECONDS)} ث)
          </button>
        )}

        {recordingUrl && !isRecording && (
          <>
            <button
              type="button"
              onClick={playOwnRecording}
              className={buttonStyles({ variant: "gold", size: "md" })}
            >
              <Play aria-hidden="true" />
              {playingOwn ? "جارٍ تشغيل صوتك…" : "استمع لتسجيلي"}
            </button>
            <button
              type="button"
              onClick={clearRecording}
              aria-label="حذف التسجيل"
              className={buttonStyles({ variant: "outline", size: "sm" })}
            >
              <Trash2 aria-hidden="true" />
              حذف
            </button>
          </>
        )}
      </div>

      {errorMessage && (
        <p role="alert" className="mt-3 text-sm font-bold text-destructive">
          {errorMessage}
        </p>
      )}

      <p className="mt-3 text-xs font-medium text-muted-foreground">
        الخصوصية: التسجيل محفوظ مؤقتًا على جهازك فقط لإعادة السماع، ولا يُرفع إلى أي خادم، ولا تُمنح
        درجة آلية لنطق الطفل.
      </p>
    </div>
  );
}
