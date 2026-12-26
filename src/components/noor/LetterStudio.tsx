import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Gamepad2,
  Layers,
  PenLine,
  Sparkles,
  Volume2,
  XCircle,
} from "lucide-react";

import { buttonStyles } from "@/components/noor/button-styles";
import { LetterIllustration } from "@/components/noor/LetterIllustration";
import { LetterWritingCanvas } from "@/components/noor/LetterWritingCanvas";
import { VoiceRecorderPanel } from "@/components/noor/VoiceRecorderPanel";
import { Card, NoticeBanner } from "@/components/noor/ui-bits";
import { toArabicDigits } from "@/lib/arabic";
import {
  ARABIC_LETTERS,
  buildLetterQuizItems,
  findArabicLetter,
  getSimilarLettersFor,
} from "@/lib/arabic-letters";
import { SPEECH_EVALUATION_NOTE, stopAudio } from "@/lib/audio";
import { findCurriculumItem, UNIT_1_LETTER_IDS } from "@/lib/curriculum";
import { cn } from "@/lib/utils";

type StudioTab = "forms" | "harakat" | "madd" | "writing" | "reading" | "quiz";

const UNIT_1_LETTERS = UNIT_1_LETTER_IDS.map((id) =>
  ARABIC_LETTERS.find((l) => l.id === id),
).filter((l): l is (typeof ARABIC_LETTERS)[number] => Boolean(l));

function resolveUnit1Letter(raw?: string | undefined) {
  if (!raw) return UNIT_1_LETTERS[0]!;
  const found = findArabicLetter(raw);
  if (found && UNIT_1_LETTERS.some((l) => l.id === found.id)) return found;
  return UNIT_1_LETTERS[0]!;
}

export function LetterStudio({ initialLetter }: { initialLetter?: string | undefined }) {
  const [activeId, setActiveId] = useState<string>(() => resolveUnit1Letter(initialLetter).id);
  const [activeTab, setActiveTab] = useState<StudioTab>("forms");

  // Interactive comprehension state
  const [readingPicked, setReadingPicked] = useState<number | null>(null);

  // Interactive mini-quiz state
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  // Missing-letter mini-practice state inside "forms" tab
  const [missingPicked, setMissingPicked] = useState<string | null>(null);

  useEffect(() => {
    if (initialLetter) {
      setActiveId(resolveUnit1Letter(initialLetter).id);
    }
  }, [initialLetter]);

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, []);

  const letter = resolveUnit1Letter(activeId);
  const similarPeers = useMemo(
    () => getSimilarLettersFor(letter.id).filter((p) => UNIT_1_LETTERS.some((u) => u.id === p.id)),
    [letter.id],
  );
  const quizItems = useMemo(() => buildLetterQuizItems(letter.id), [letter.id]);
  const curriculumRef = letter.curriculumItemId
    ? findCurriculumItem(letter.curriculumItemId)
    : undefined;

  const missingOptions = useMemo(() => {
    const raw = [
      letter.missingChallenge.targetForm,
      ...letter.missingChallenge.distractors.slice(0, 2),
    ];
    return raw.filter((v, idx, arr) => arr.indexOf(v) === idx);
  }, [letter]);

  function selectLetter(id: string) {
    setActiveId(resolveUnit1Letter(id).id);
    setReadingPicked(null);
    setMissingPicked(null);
    setQuizAnswers({});
  }

  function changeTab(next: StudioTab) {
    setActiveTab(next);
  }

  const tabs: ReadonlyArray<{ id: StudioTab; label: string }> = [
    { id: "forms", label: "١. الأشكال والتدريب" },
    { id: "harakat", label: "٢. الحركات والتنوين" },
    { id: "madd", label: "٣. المدود والمقاطع" },
    { id: "writing", label: "٤. الكتابة التفاعلية" },
    { id: "reading", label: "٥. القراءة والتسجيل" },
    { id: "quiz", label: "٦. الاختبار واللعب" },
  ];
  const currentTabIndex = tabs.findIndex((t) => t.id === activeTab);
  const prevTab = currentTabIndex > 0 ? tabs[currentTabIndex - 1] : undefined;
  const nextTab =
    currentTabIndex >= 0 && currentTabIndex < tabs.length - 1
      ? tabs[currentTabIndex + 1]
      : undefined;

  return (
    <div className="space-y-8">
      <NoticeBanner title="أمثلة تدريبية من محرك الحروف — وليست نصوص الكتاب المدرسي">
        جميع الكلمات والرسومات والجمل هنا أمثلة تأسيسية عامة للتدريب على نطق الحروف وقراءتها، ولا
        تُنسب إلى كتاب «العربية لغتي» قبل رفع ملف PDF الأصلي ومراجعته.
      </NoticeBanner>

      {/* Unit 1 («أسرتي») letter selector */}
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-foreground">
              حروف الوحدة الأولى «أسرتي» ({toArabicDigits(UNIT_1_LETTERS.length)} حروف)
            </h2>
            <p className="text-sm text-muted-foreground">{SPEECH_EVALUATION_NOTE}</p>
          </div>
          <span className="rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">
            الألف · الواو · الياء · الباء · الميم
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {UNIT_1_LETTERS.map((item) => {
            const active = item.id === letter.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => selectLetter(item.id)}
                className={cn(
                  "flex min-h-16 flex-col items-center justify-center rounded-2xl border-2 px-3 py-2 transition-transform hover:-translate-y-0.5 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                  active
                    ? "border-primary bg-gradient-primary text-primary-foreground shadow-pop"
                    : "border-border bg-secondary/45 text-foreground hover:border-primary/50",
                )}
              >
                <span className="font-display text-3xl font-black leading-none">{item.symbol}</span>
                <span className="mt-1 text-xs font-bold opacity-90">
                  {item.name.replace(/^ال/, "")}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Selected Letter Hero Card */}
      <Card className="overflow-hidden border-2 border-primary/25 p-0">
        <div className="grid items-center gap-6 bg-gradient-hero p-6 sm:p-8 md:grid-cols-[auto_minmax(0,1fr)_auto]">
          <div className="mx-auto flex size-32 flex-col items-center justify-center rounded-3xl bg-gradient-primary text-primary-foreground shadow-pop sm:size-36">
            <span className="font-display text-6xl font-black leading-none">{letter.symbol}</span>
            <span className="mt-1 text-sm font-bold">الوحدة الأولى</span>
          </div>

          <div className="min-w-0 text-center md:text-start">
            <h2 className="text-3xl font-black text-foreground sm:text-4xl">حرف {letter.name}</h2>
            <p className="mt-2 text-lg font-bold text-primary">
              كلمة تدريبية: «{letter.exampleWord.word}» — {letter.exampleWord.meaning}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {curriculumRef
                ? `مرتبط بفهرس الوحدة الأولى: ${curriculumRef.title} (صفحة ${toArabicDigits(curriculumRef.page)} — بانتظار PDF الأصلي)`
                : "ضمن حروف الوحدة الأولى «أسرتي»"}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-3 md:justify-start">
              <button
                type="button"
                onClick={() => changeTab("madd")}
                className={buttonStyles({ variant: "gold", size: "md" })}
              >
                <Layers aria-hidden="true" />
                المدود والمقاطع
              </button>
              <button
                type="button"
                onClick={() => changeTab("writing")}
                className={buttonStyles({ variant: "outline", size: "md" })}
              >
                <PenLine aria-hidden="true" />
                تدرّب على الكتابة
              </button>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-2 text-xs font-bold text-muted-foreground shadow-soft">
                <Volume2 className="size-4 text-primary" aria-hidden="true" />
                تسجيل MP3 لهذا الحرف قيد الإضافة
              </span>
            </div>
          </div>

          <div className="mx-auto shrink-0">
            <LetterIllustration
              kind={letter.exampleWord.illustrationKey}
              alt={letter.exampleWord.imageAlt}
              className="size-36 sm:size-40"
            />
          </div>
        </div>
      </Card>

      {/* Navigation tabs inside Letter Studio */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="أقسام تعلم الحرف">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => changeTab(tab.id)}
            className={cn(
              buttonStyles({ variant: activeTab === tab.id ? "primary" : "soft", size: "md" }),
              "whitespace-nowrap",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Forms & Visual Explanation */}
      {activeTab === "forms" && (
        <div className="space-y-6">
          <Card>
            <h3 className="text-2xl font-extrabold text-foreground">
              أشكال حرف {letter.name} في الكلمات
            </h3>
            <p className="mt-1 text-muted-foreground">{letter.forms.visualTip}</p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: "منفصل", form: letter.forms.isolated, note: "يقف وحده" },
                {
                  label: "أول الكلمة",
                  form: letter.forms.initial,
                  note: letter.forms.connectsLeft ? "يمسك ما بعده" : "لا يمسك ما بعده",
                },
                { label: "وسط الكلمة", form: letter.forms.medial, note: "في منتصف الكلمة" },
                { label: "آخر الكلمة", form: letter.forms.final, note: "يغلق الكلمة" },
              ].map((entry) => (
                <div
                  key={entry.label}
                  className="rounded-3xl border-2 border-border bg-secondary/35 p-5 text-center"
                >
                  <span className="block text-sm font-bold text-primary">{entry.label}</span>
                  <span className="my-2 block font-display text-5xl font-black text-foreground">
                    {entry.form}
                  </span>
                  <span className="text-xs font-bold text-muted-foreground">{entry.note}</span>
                </div>
              ))}
            </div>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <h3 className="text-xl font-extrabold text-foreground">حروف متشابهة قريبة منه</h3>
              <p className="mt-2 text-muted-foreground">{letter.similarHint}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                {similarPeers.map((peer) => (
                  <button
                    key={peer.id}
                    type="button"
                    onClick={() => selectLetter(peer.id)}
                    className={cn(
                      "flex min-h-14 items-center gap-2 rounded-2xl border-2 px-4 py-2 font-display font-bold",
                      peer.id === letter.id
                        ? "border-primary bg-secondary text-primary"
                        : "border-border bg-card text-foreground",
                    )}
                  >
                    <span className="text-2xl">{peer.symbol}</span>
                    <span>{peer.name}</span>
                  </button>
                ))}
              </div>
            </Card>

            <Card>
              <h3 className="text-xl font-extrabold text-foreground">
                تدريب سريع: أكمل الشكل الناقص ({letter.missingChallenge.positionLabel})
              </h3>
              <div
                dir="rtl"
                className="mt-4 inline-flex items-center gap-1 rounded-2xl bg-secondary px-6 py-3 font-display text-3xl font-black text-foreground"
              >
                <span>{letter.missingChallenge.prefix}</span>
                <span className="rounded-xl border-2 border-dashed border-primary bg-card px-3 text-primary">
                  {missingPicked === letter.missingChallenge.targetForm
                    ? letter.missingChallenge.targetForm
                    : "؟"}
                </span>
                <span>{letter.missingChallenge.suffix}</span>
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                {missingOptions.map((opt) => {
                  const isCorrect = opt === letter.missingChallenge.targetForm;
                  const chosen = missingPicked === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setMissingPicked(opt);
                      }}
                      className={cn(
                        "min-h-14 min-w-16 rounded-2xl border-2 px-5 font-display text-2xl font-black",
                        chosen && isCorrect
                          ? "border-success bg-success/15 text-foreground"
                          : chosen && !isCorrect
                            ? "border-destructive bg-destructive/15 text-foreground"
                            : "border-border bg-card text-foreground hover:border-primary",
                      )}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {missingPicked && (
                <p className="mt-3 text-sm font-bold text-primary">
                  {missingPicked === letter.missingChallenge.targetForm
                    ? `رائع! الكلمة الكاملة هي «${letter.missingChallenge.fullWord}».`
                    : "تأمّل موضع الحرف في الكلمة وحاول مرة أخرى!"}
                </p>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* Tab 2: Harakat, Sukun, Shadda, Tanween */}
      {activeTab === "harakat" && (
        <div className="space-y-6">
          <Card>
            <h3 className="text-2xl font-extrabold text-foreground">
              الحركات القصيرة والسكون والشدة
            </h3>
            <p className="mt-1 text-muted-foreground">
              تأمّل صوت الحرف مع الحركات القصيرة والسكون والشدة:
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {[
                { name: "الفتحة", mark: letter.harakat.fatha, hint: "نفتح الفم" },
                { name: "الضمة", mark: letter.harakat.damma, hint: "نضم الشفتين" },
                { name: "الكسرة", mark: letter.harakat.kasra, hint: "نكسر الصوت لأسفل" },
                { name: "السكون", mark: letter.harakat.sukun, hint: "وقفة هادئة على الحرف" },
                { name: "الشدة", mark: letter.harakat.shadda, hint: "نشدّد على الحرف مرتين" },
              ].map((item) => (
                <div
                  key={item.name}
                  className="rounded-3xl border-2 border-border bg-secondary/40 p-5 text-center"
                >
                  <span className="block text-sm font-bold text-primary">{item.name}</span>
                  <span className="my-2 block font-display text-5xl font-black text-foreground">
                    {item.mark}
                  </span>
                  <span className="text-xs text-muted-foreground">{item.hint}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <h3 className="text-2xl font-extrabold text-foreground">التنوين بأنواعه الثلاثة</h3>
            <p className="mt-1 text-muted-foreground">
              نسمع صوت نون ساكنة في آخر الكلمة دون أن نكتبها (مهارة إثرائية مساندة):
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {[
                { name: "تنوين الفتح", form: letter.tanween.fath },
                { name: "تنوين الضم", form: letter.tanween.damm },
                { name: "تنوين الكسر", form: letter.tanween.kasr },
              ].map((item) => (
                <div
                  key={item.name}
                  className="rounded-3xl border-2 border-border bg-accent p-5 text-center"
                >
                  <span className="block text-sm font-bold text-accent-foreground">
                    {item.name}
                  </span>
                  <span className="mt-2 block font-display text-5xl font-black text-foreground">
                    {item.form}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Tab 3: Madd & Syllables */}
      {activeTab === "madd" && (
        <div className="space-y-6">
          <Card>
            <h3 className="text-2xl font-extrabold text-foreground">المدود الثلاثة (صوت طويل)</h3>
            <p className="mt-1 text-muted-foreground">
              قارن بين الحركة القصيرة وحرف المد الطويل بالألف والواو والياء:
            </p>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {[
                { title: "مد بالألف", short: letter.harakat.fatha, long: letter.madd.alif },
                { title: "مد بالواو", short: letter.harakat.damma, long: letter.madd.waw },
                { title: "مد بالياء", short: letter.harakat.kasra, long: letter.madd.ya },
              ].map((pair) => (
                <div
                  key={pair.title}
                  className="rounded-3xl border-2 border-border bg-secondary/40 p-5 text-center"
                >
                  <span className="block text-sm font-bold text-primary">{pair.title}</span>
                  <div className="mt-3 flex items-center justify-center gap-4 font-display">
                    <span className="rounded-2xl bg-card px-4 py-2 text-3xl font-bold text-muted-foreground">
                      {pair.short}
                    </span>
                    <ArrowLeft className="size-5 text-primary" aria-hidden="true" />
                    <span className="rounded-2xl bg-gradient-gold px-5 py-2 text-4xl font-black text-gold-foreground">
                      {pair.long}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <h3 className="text-2xl font-extrabold text-foreground">
              المقاطع الصوتية في الكلمات التدريبية
            </h3>
            <p className="mt-1 text-muted-foreground">تأمّل تقسيم الكلمات إلى مقاطع صوتية واضحة:</p>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {[letter.exampleWord, ...letter.practiceWords].map((pw) => (
                <div
                  key={pw.word}
                  className="flex flex-col justify-between gap-4 rounded-3xl border border-border bg-secondary/35 p-5"
                >
                  <div>
                    <span className="font-display text-3xl font-black text-foreground">
                      {pw.word}
                    </span>
                    <p className="mt-1 text-sm text-muted-foreground">{pw.meaning}</p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {pw.syllables.map((syl, sIdx) => (
                      <span
                        key={`${pw.word}-${sIdx}`}
                        className="inline-flex min-h-11 items-center rounded-2xl bg-card px-4 font-display text-xl font-black text-primary shadow-soft"
                      >
                        {syl}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Tab 4: Real Interactive Writing Canvas */}
      {activeTab === "writing" && (
        <Card>
          <LetterWritingCanvas letter={letter} />
        </Card>
      )}

      {/* Tab 5: Simple Sentences, Local Voice Recording & Reading Comprehension */}
      {activeTab === "reading" && (
        <div className="space-y-6">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-2xl font-extrabold text-foreground">قراءة الجملة وفهم المقروء</h3>
              <span className="rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">
                تسجيل MP3 للجملة قيد الإضافة
              </span>
            </div>

            <div className="mt-5 rounded-3xl bg-secondary/55 p-6 text-center">
              <p className="font-display text-2xl font-black text-foreground sm:text-3xl">
                {letter.reading.sentence}
              </p>
            </div>

            <p className="mt-6 text-xl font-extrabold text-foreground">{letter.reading.question}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {letter.reading.options.map((opt, idx) => {
                const picked = readingPicked === idx;
                const isCorrect = idx === letter.reading.correctIndex;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setReadingPicked(idx);
                    }}
                    className={cn(
                      "min-h-16 rounded-2xl border-2 p-4 font-display text-lg font-bold transition-transform hover:-translate-y-0.5",
                      picked && isCorrect
                        ? "border-success bg-success/15 text-foreground"
                        : picked && !isCorrect
                          ? "border-destructive bg-destructive/15 text-foreground"
                          : "border-border bg-card text-foreground hover:border-primary",
                    )}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {readingPicked !== null && (
              <p className="mt-4 flex items-center gap-2 font-display text-lg font-bold text-primary">
                {readingPicked === letter.reading.correctIndex ? (
                  <>
                    <CheckCircle2 className="size-6 text-success" aria-hidden="true" />
                    أحسنت! قرأت الجملة وفهمتها جيدًا.
                  </>
                ) : (
                  <>
                    <XCircle className="size-6 text-destructive" aria-hidden="true" />
                    اقرأ الجملة مرة ثانية لتجد الإجابة الصحيحة.
                  </>
                )}
              </p>
            )}
          </Card>

          <VoiceRecorderPanel modelText={letter.exampleWord.word} modelLabel="كلمة" />
        </div>
      )}

      {/* Tab 5: Quick Mini-Quiz & Direct Game Launch */}
      {activeTab === "quiz" && (
        <div className="space-y-6">
          <Card>
            <h3 className="text-2xl font-extrabold text-foreground">
              اختبار سريع على حرف {letter.name} (تدريبي)
            </h3>
            <div className="mt-5 space-y-5">
              {quizItems.map((q, qIdx) => {
                const picked = quizAnswers[q.id];
                const isDone = picked !== undefined;
                return (
                  <div key={q.id} className="rounded-3xl border border-border bg-secondary/30 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-display text-lg font-extrabold text-foreground">
                        {toArabicDigits(qIdx + 1)}. {q.prompt}
                      </p>
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                      {q.options.map((opt, oIdx) => {
                        const chosen = picked === oIdx;
                        const right = oIdx === q.correctIndex;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setQuizAnswers((prev) => ({ ...prev, [q.id]: oIdx }));
                            }}
                            className={cn(
                              "min-h-14 rounded-2xl border-2 px-4 py-2 font-display text-lg font-bold",
                              chosen && right
                                ? "border-success bg-success/15 text-foreground"
                                : chosen && !right
                                  ? "border-destructive bg-destructive/15 text-foreground"
                                  : "border-border bg-card text-foreground hover:border-primary",
                            )}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {isDone && (
                      <p className="mt-3 text-sm font-bold text-primary">{q.explanation}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="bg-gradient-hero">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h3 className="flex items-center gap-2 text-2xl font-extrabold text-foreground">
                  <Gamepad2 className="size-7 text-primary" aria-hidden="true" />
                  العب الآن على حرف {letter.name}!
                </h3>
                <p className="mt-1 text-muted-foreground">
                  انتقل مباشرة إلى إحدى الألعاب التفاعلية مع تركيز الأسئلة على هذا الحرف.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/games"
                  search={{ game: "letter_picture", letter: letter.id }}
                  className={buttonStyles({ size: "md" })}
                >
                  مطابقة الحرف بالصورة
                </Link>
                <Link
                  to="/games"
                  search={{ game: "missing_letter", letter: letter.id }}
                  className={buttonStyles({ variant: "gold", size: "md" })}
                >
                  <Sparkles aria-hidden="true" />
                  الحرف الناقص
                </Link>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Step-by-step navigation inside the letter flow */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-secondary/35 p-4">
        {prevTab ? (
          <button
            type="button"
            onClick={() => changeTab(prevTab.id)}
            className={buttonStyles({ variant: "outline", size: "md" })}
          >
            <ArrowRight aria-hidden="true" />
            السابق: {prevTab.label}
          </button>
        ) : (
          <span />
        )}
        {nextTab && (
          <button
            type="button"
            onClick={() => changeTab(nextTab.id)}
            className={buttonStyles({ variant: "primary", size: "md" })}
          >
            التالي: {nextTab.label}
            <ArrowLeft aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Helpful footer bridge */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link to="/lessons" className={buttonStyles({ variant: "outline", size: "md" })}>
          <BookOpen aria-hidden="true" />
          عرض دروس الوحدة الأولى «أسرتي»
        </Link>
        <Link to="/games" className={buttonStyles({ variant: "primary", size: "md" })}>
          <Gamepad2 aria-hidden="true" />
          الذهاب إلى ألعاب الوحدة الأولى
          <ArrowLeft aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
