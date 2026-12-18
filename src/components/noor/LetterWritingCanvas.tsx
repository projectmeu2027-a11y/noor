import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  PenLine,
  Play,
  RotateCcw,
  Trash2,
  Undo2,
} from "lucide-react";

import { buttonStyles } from "@/components/noor/button-styles";
import { toArabicDigits } from "@/lib/arabic";
import type { ArabicLetterData } from "@/lib/arabic-letters";
import { playSuccessTone } from "@/lib/audio";
import { cn } from "@/lib/utils";

type PracticeMode = "trace" | "free";
type TargetShape = "isolated" | "initial" | "medial" | "final" | "word";

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  points: Point[];
  color: string;
  width: number;
}

const PEN_COLORS = [
  { id: "primary", label: "بنفسجي نور", hex: "#5B21B6" },
  { id: "plum", label: "أرجواني", hex: "#7E22CE" },
  { id: "amber", label: "ذهبي دافئ", hex: "#B45309" },
  { id: "teal", label: "أخضر هادئ", hex: "#0F766E" },
] as const;

const PEN_SIZES = [
  { id: "sm", label: "رفيع", value: 6 },
  { id: "md", label: "متوسط", value: 11 },
  { id: "lg", label: "عريض", value: 17 },
] as const;

const LOGICAL_WIDTH = 560;
const LOGICAL_HEIGHT = 270;

export function LetterWritingCanvas({ letter }: { letter: ArabicLetterData }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const activeStrokeRef = useRef<Stroke | null>(null);

  const [mode, setMode] = useState<PracticeMode>("trace");
  const [targetShape, setTargetShape] = useState<TargetShape>("isolated");
  const [peekGuide, setPeekGuide] = useState(false);
  const [color, setColor] = useState<string>(PEN_COLORS[0].hex);
  const [penWidth, setPenWidth] = useState<number>(PEN_SIZES[1].value);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [attemptMarked, setAttemptMarked] = useState(false);
  const [demoProgress, setDemoProgress] = useState<number | null>(null);
  const demoRafRef = useRef<number | null>(null);

  const displayText =
    targetShape === "word" ? letter.exampleWord.plainWord : letter.forms[targetShape];
  const shapeLabel =
    targetShape === "isolated"
      ? "منفصل"
      : targetShape === "initial"
        ? "أول الكلمة"
        : targetShape === "medial"
          ? "وسط الكلمة"
          : targetShape === "final"
            ? "آخر الكلمة"
            : `كلمة «${letter.exampleWord.word}»`;

  const renderCanvas = useCallback(
    (currentStrokes: Stroke[], inProgress: Stroke | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
      const targetW = Math.round(LOGICAL_WIDTH * dpr);
      const targetH = Math.round(LOGICAL_HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Warm notebook paper background
      ctx.fillStyle = "#FFFDF9";
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      // Arabic writing guidelines (top line, middle dashed line, solid baseline, descender line)
      ctx.strokeStyle = "#E9D5FF";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(24, 62);
      ctx.lineTo(LOGICAL_WIDTH - 24, 62);
      ctx.moveTo(24, 126);
      ctx.lineTo(LOGICAL_WIDTH - 24, 126);
      ctx.moveTo(24, 226);
      ctx.lineTo(LOGICAL_WIDTH - 24, 226);
      ctx.stroke();

      // Solid baseline where Arabic letters rest
      ctx.setLineDash([]);
      ctx.strokeStyle = "#C084FC";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(24, 178);
      ctx.lineTo(LOGICAL_WIDTH - 24, 178);
      ctx.stroke();

      // RTL writing direction hint at top
      ctx.fillStyle = "#7C3AED";
      ctx.font = '700 13px "Tajawal", sans-serif';
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText("ابدأ الكتابة من اليمين ← إلى اليسار", LOGICAL_WIDTH - 28, 30);

      // Ghost trace guide in trace mode OR peek mode during freehand writing
      const showGuide = mode === "trace" || peekGuide;
      if (showGuide) {
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const fontSize = targetShape === "word" ? 112 : 158;
        ctx.font = `900 ${fontSize}px "Cairo", "Tajawal", sans-serif`;
        ctx.fillStyle = mode === "trace" ? "rgba(124, 58, 237, 0.14)" : "rgba(124, 58, 237, 0.08)";
        ctx.strokeStyle =
          mode === "trace" ? "rgba(124, 58, 237, 0.42)" : "rgba(124, 58, 237, 0.25)";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.fillText(displayText, LOGICAL_WIDTH / 2, 146);
        ctx.strokeText(displayText, LOGICAL_WIDTH / 2, 146);
        ctx.restore();
      }

      // Draw completed and active strokes smoothly
      const allStrokes = inProgress ? [...currentStrokes, inProgress] : currentStrokes;
      for (const stroke of allStrokes) {
        if (stroke.points.length === 0) continue;
        ctx.strokeStyle = stroke.color;
        ctx.fillStyle = stroke.color;
        ctx.lineWidth = stroke.width;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        if (stroke.points.length === 1) {
          const p = stroke.points[0]!;
          ctx.beginPath();
          ctx.arc(p.x, p.y, stroke.width / 2, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        ctx.beginPath();
        const first = stroke.points[0]!;
        ctx.moveTo(first.x, first.y);
        for (let i = 1; i < stroke.points.length; i++) {
          const p = stroke.points[i]!;
          ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }

      // Animated RTL writing direction demonstration marker
      if (demoProgress !== null) {
        const span = targetShape === "word" ? 290 : 170;
        const startX = LOGICAL_WIDTH / 2 + span / 2;
        const endX = LOGICAL_WIDTH / 2 - span / 2;
        const guideX = startX + (endX - startX) * demoProgress;
        const guideY = 148 + Math.sin(demoProgress * Math.PI * 2) * 18;
        ctx.save();
        ctx.strokeStyle = "#F59E0B";
        ctx.lineWidth = 5;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(startX, 148);
        ctx.lineTo(guideX, guideY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#F59E0B";
        ctx.beginPath();
        ctx.arc(guideX, guideY, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(guideX, guideY, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    },
    [demoProgress, displayText, mode, peekGuide, targetShape],
  );

  useEffect(() => {
    renderCanvas(strokes, activeStrokeRef.current);
  }, [renderCanvas, strokes]);

  // Reset canvas when switching letter or shape
  useEffect(() => {
    setStrokes([]);
    setAttemptMarked(false);
    setPeekGuide(false);
    setDemoProgress(null);
    if (demoRafRef.current !== null) {
      window.cancelAnimationFrame(demoRafRef.current);
      demoRafRef.current = null;
    }
  }, [letter.id, targetShape, mode]);

  useEffect(() => {
    return () => {
      if (demoRafRef.current !== null) {
        window.cancelAnimationFrame(demoRafRef.current);
      }
    };
  }, []);

  function runDirectionDemo() {
    if (demoRafRef.current !== null) {
      window.cancelAnimationFrame(demoRafRef.current);
    }
    const startTime = performance.now();
    const duration = 2200;
    const step = (now: number) => {
      const ratio = Math.min(1, (now - startTime) / duration);
      setDemoProgress(ratio);
      if (ratio < 1) {
        demoRafRef.current = window.requestAnimationFrame(step);
      } else {
        demoRafRef.current = null;
        window.setTimeout(() => setDemoProgress(null), 500);
      }
    };
    demoRafRef.current = window.requestAnimationFrame(step);
  }

  function getLogicalPoint(event: ReactPointerEvent<HTMLCanvasElement>): Point {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = LOGICAL_WIDTH / (rect.width || 1);
    const scaleY = LOGICAL_HEIGHT / (rect.height || 1);
    return {
      x: Math.max(0, Math.min(LOGICAL_WIDTH, (event.clientX - rect.left) * scaleX)),
      y: Math.max(0, Math.min(LOGICAL_HEIGHT, (event.clientY - rect.top) * scaleY)),
    };
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLCanvasElement>) {
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic events in tests or unsupported browsers
    }
    drawingRef.current = true;
    const stroke: Stroke = {
      points: [getLogicalPoint(event)],
      color,
      width: penWidth,
    };
    activeStrokeRef.current = stroke;
    renderCanvas(strokes, stroke);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !activeStrokeRef.current) return;
    event.preventDefault();
    const point = getLogicalPoint(event);
    activeStrokeRef.current.points.push(point);
    renderCanvas(strokes, activeStrokeRef.current);
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !activeStrokeRef.current) return;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore if capture wasn't active
    }
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    drawingRef.current = false;
    setStrokes((prev) => [...prev, finished]);
    setAttemptMarked(false);
  }

  function handleUndo() {
    setStrokes((prev) => prev.slice(0, -1));
    setAttemptMarked(false);
  }

  function handleClear() {
    setStrokes([]);
    setAttemptMarked(false);
  }

  const totalPoints = strokes.reduce((sum, s) => sum + s.points.length, 0);
  const hasMeaningfulDrawing = totalPoints >= 6;

  function markAttemptDone() {
    if (!hasMeaningfulDrawing) return;
    setAttemptMarked(true);
    playSuccessTone();
  }

  const shapes: ReadonlyArray<{ id: TargetShape; label: string }> = [
    { id: "isolated", label: `منفصل (${letter.forms.isolated})` },
    { id: "initial", label: `أول (${letter.forms.initial})` },
    { id: "medial", label: `وسط (${letter.forms.medial})` },
    { id: "final", label: `آخر (${letter.forms.final})` },
    { id: "word", label: `كلمة (${letter.exampleWord.word})` },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-2xl font-extrabold text-foreground">
            <PenLine className="size-6 text-primary" aria-hidden="true" />
            تدرّب على كتابة حرف {letter.name} — {shapeLabel}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            استخدم إصبعك على الهاتف أو الفأرة على الحاسوب لتتبع الحرف ثم جرب كتابته بنفسك.
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="وضع الكتابة">
          <button
            type="button"
            aria-pressed={mode === "trace"}
            onClick={() => setMode("trace")}
            className={buttonStyles({ variant: mode === "trace" ? "primary" : "soft", size: "sm" })}
          >
            ١. تتبّع الحرف
          </button>
          <button
            type="button"
            aria-pressed={mode === "free"}
            onClick={() => setMode("free")}
            className={buttonStyles({ variant: mode === "free" ? "gold" : "soft", size: "sm" })}
          >
            ٢. اكتب بنفسك
          </button>
        </div>
      </div>

      {/* Shape selector */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="اختر شكل الحرف للتدريب">
        {shapes.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={targetShape === s.id}
            onClick={() => setTargetShape(s.id)}
            className={cn(
              "min-h-11 rounded-2xl border-2 px-4 font-display text-sm font-bold transition-colors",
              targetShape === s.id
                ? "border-primary bg-secondary text-primary"
                : "border-border bg-card text-foreground hover:border-primary/40",
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Model direction tip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-secondary/50 px-4 py-3 text-sm font-bold text-foreground">
        <span className="flex items-center gap-2">
          <ArrowLeft className="size-4 text-primary" aria-hidden="true" />
          إرشاد الاتجاه: {letter.forms.visualTip}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={runDirectionDemo}
            className={buttonStyles({ variant: "soft", size: "sm" })}
          >
            <Play className="size-4" aria-hidden="true" />
            شاهد اتجاه الكتابة
          </button>
          {mode === "free" && (
            <button
              type="button"
              aria-pressed={peekGuide}
              onClick={() => setPeekGuide((v) => !v)}
              className={buttonStyles({ variant: "outline", size: "sm" })}
            >
              {peekGuide ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              {peekGuide ? "إخفاء التلميح" : "تلميح خفيف"}
            </button>
          )}
        </div>
      </div>

      {/* Canvas wrapper */}
      <div className="overflow-hidden rounded-3xl border-2 border-primary/30 bg-card shadow-soft">
        <canvas
          ref={canvasRef}
          aria-label={`لوحة كتابة حرف ${letter.name} (${shapeLabel})`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="block aspect-[560/270] w-full cursor-crosshair touch-none"
        />
      </div>

      {/* Tools bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2" role="group" aria-label="ألوان القلم">
            {PEN_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-label={c.label}
                aria-pressed={color === c.hex}
                onClick={() => setColor(c.hex)}
                className={cn(
                  "size-9 rounded-full border-2 transition-transform hover:scale-105",
                  color === c.hex
                    ? "scale-110 border-foreground ring-2 ring-primary/40"
                    : "border-border",
                )}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5" role="group" aria-label="سمك القلم">
            {PEN_SIZES.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={penWidth === s.value}
                onClick={() => setPenWidth(s.value)}
                className={cn(
                  "min-h-9 rounded-full border px-3 text-xs font-bold",
                  penWidth === s.value
                    ? "border-primary bg-secondary text-primary"
                    : "border-border bg-card text-foreground",
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={strokes.length === 0}
            className={buttonStyles({ variant: "outline", size: "sm" })}
          >
            <Undo2 aria-hidden="true" />
            تراجع
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={strokes.length === 0}
            className={buttonStyles({ variant: "outline", size: "sm" })}
          >
            <Trash2 aria-hidden="true" />
            مسح اللوحة
          </button>
          <button
            type="button"
            onClick={markAttemptDone}
            disabled={!hasMeaningfulDrawing}
            className={buttonStyles({ variant: "gold", size: "sm" })}
          >
            <CheckCircle2 aria-hidden="true" />
            أنهيت المحاولة
          </button>
        </div>
      </div>

      {/* Honest encouraging feedback (never fakes automatic handwriting grading) */}
      <div
        role="status"
        className={cn(
          "rounded-2xl border p-4 text-sm font-bold",
          attemptMarked
            ? "border-success bg-success/10 text-foreground"
            : "border-border bg-muted text-muted-foreground",
        )}
      >
        {attemptMarked ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-foreground">
              أحسنت المحاولة! رسمت {toArabicDigits(strokes.length)} خطوط. قارن كتابتك بالشكل
              النموذجي «{displayText}»، وجرّب الآن{" "}
              {mode === "trace" ? "وضع (اكتب بنفسك)!" : "شكلًا آخر أو كلمة كاملة!"}
            </span>
            {mode === "trace" && (
              <button
                type="button"
                onClick={() => setMode("free")}
                className={buttonStyles({ size: "sm" })}
              >
                <RotateCcw aria-hidden="true" />
                الانتقال للكتابة المستقلة
              </button>
            )}
          </div>
        ) : (
          <span>
            {strokes.length === 0
              ? "ابدأ بالرسم داخل اللوحة لتدرّب يدك على اتجاه الكتابة العربية."
              : `رسمت حتى الآن ${toArabicDigits(strokes.length)} خط — أكمل الرسم ثم اضغط «أنهيت المحاولة».`}{" "}
            لا تُمنح درجات آلية زائفة للخط؛ التقييم الصادق يكون بمقارنة كتابتك بالنموذج أو مع ولي
            الأمر.
          </span>
        )}
      </div>
    </div>
  );
}
