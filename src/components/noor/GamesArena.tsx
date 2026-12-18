import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Ear,
  Eye,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Puzzle,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  Volume2,
  XCircle,
} from "lucide-react";

import gameWorldArt from "@/assets/images/noor_game_world_1797086126863.jpg";
import { AudioControlsBar } from "@/components/noor/AudioControlsBar";
import { buttonStyles } from "@/components/noor/button-styles";
import { LetterIllustration } from "@/components/noor/LetterIllustration";
import { Mascot } from "@/components/noor/Mascot";
import { Noor3DCharacter } from "@/components/noor/Noor3DCharacter";
import { Card, NoticeBanner, ProgressBar } from "@/components/noor/ui-bits";
import { toArabicDigits } from "@/lib/arabic";
import { getNoorStateSpec, type NoorState } from "@/lib/noor-states";
import {
  ARABIC_LETTERS,
  findArabicLetter,
  getSimilarLettersFor,
  type ArabicLetterData,
} from "@/lib/arabic-letters";
import {
  playNoorReactionSound,
  SPEECH_EVALUATION_NOTE,
  speakArabic,
  stopSpeaking,
} from "@/lib/audio";
import {
  bestScoreByGame,
  clearGameAttempts,
  GAME_DEFINITIONS,
  GAME_STORAGE_DISCLAIMER,
  getGameAttempts,
  recordGameAttempt,
  type GameAttemptRecord,
  type GameType,
} from "@/lib/game-attempts";
import { cn } from "@/lib/utils";

const GAME_ICONS: Record<GameType, typeof Puzzle> = {
  letter_picture: ImageIcon,
  listen_pick_letter: Ear,
  drag_order_word: GripVertical,
  missing_letter: Puzzle,
  similar_letters: Eye,
  word_picture: BookOpenCheck,
  build_syllables: Layers,
  read_comprehension: Sparkles,
};

const ROUND_LENGTH = 5;

function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const current = copy[i];
    const swap = copy[j];
    if (current !== undefined && swap !== undefined) {
      copy[i] = swap;
      copy[j] = current;
    }
  }
  return copy;
}

function pickLettersPool(focusLetterId?: string | null): ArabicLetterData[] {
  const focus = focusLetterId ? findArabicLetter(focusLetterId) : undefined;
  const others = shuffleArray(ARABIC_LETTERS.filter((l) => l.id !== focus?.id));
  if (focus) {
    return [focus, ...others.slice(0, ROUND_LENGTH - 1)];
  }
  return others.slice(0, ROUND_LENGTH);
}

function getDistinctDistractors(target: ArabicLetterData, count: number): ArabicLetterData[] {
  return shuffleArray(ARABIC_LETTERS.filter((l) => l.id !== target.id)).slice(0, count);
}

interface RoundQuestion {
  id: string;
  kind: GameType;
  targetLetter: ArabicLetterData;
  promptText: string;
  speakText: string;
  // For option-based games (1, 2, 4, 5, 6, 8)
  choices?: {
    id: string;
    label: string;
    sublabel?: string;
    illustration?: ArabicLetterData["exampleWord"];
    isCorrect: boolean;
  }[];
  // For word/syllable assembly games (3, 7)
  sequenceTarget?: string[];
  sequencePool?: { uid: string; token: string }[];
  displayWord?: string;
  missingView?: {
    prefix: string;
    suffix: string;
    positionLabel: string;
    fullWord: string;
  };
  readingPassage?: string;
  explanation: string;
}

function buildGameRound(gameType: GameType, focusLetterId?: string | null): RoundQuestion[] {
  const pool = pickLettersPool(focusLetterId);

  return pool.map((letter, idx) => {
    switch (gameType) {
      case "letter_picture": {
        const distractors = getDistinctDistractors(letter, 3);
        const options = shuffleArray([letter, ...distractors]).map((item) => ({
          id: item.id,
          label: item.exampleWord.word,
          illustration: item.exampleWord,
          isCorrect: item.id === letter.id,
        }));
        return {
          id: `${gameType}-${idx}-${letter.id}`,
          kind: gameType,
          targetLetter: letter,
          promptText: `أي صورة تبدأ بحرف (${letter.name})؟`,
          speakText: `حرف ${letter.name}. اختر الصورة التي تبدأ بحرف ${letter.name}`,
          choices: options,
          explanation: `كلمة «${letter.exampleWord.word}» تبدأ بحرف ${letter.symbol}.`,
        };
      }
      case "listen_pick_letter": {
        const distractors = getDistinctDistractors(letter, 3);
        const options = shuffleArray([letter, ...distractors]).map((item) => ({
          id: item.id,
          label: item.symbol,
          sublabel: item.name,
          isCorrect: item.id === letter.id,
        }));
        return {
          id: `${gameType}-${idx}-${letter.id}`,
          kind: gameType,
          targetLetter: letter,
          promptText: "استمع جيدًا ثم اختر الحرف الذي سمعته:",
          speakText: `${letter.name}. ${letter.harakat.fatha}. ${letter.exampleWord.word}`,
          choices: options,
          explanation: `الصوت الذي سمعته هو لحرف (${letter.name}) «${letter.symbol}».`,
        };
      }
      case "drag_order_word": {
        // Choose a clean 2-4 letter plain word from practiceWords or exampleWord
        const chosenWord =
          letter.practiceWords.find((w) => w.plainWord.length >= 2 && w.plainWord.length <= 4) ??
          letter.exampleWord;
        const chars = Array.from(chosenWord.plainWord);
        const extraChar = ARABIC_LETTERS.find((l) => !chars.includes(l.symbol))?.symbol ?? "م";
        const poolTokens = shuffleArray(
          [...chars, extraChar].map((token, tIdx) => ({
            uid: `${idx}-${tIdx}-${token}`,
            token,
          })),
        );
        return {
          id: `${gameType}-${idx}-${letter.id}`,
          kind: gameType,
          targetLetter: letter,
          promptText: `رتّب الحروف لتكوين كلمة «${chosenWord.word}»:`,
          speakText: `رتب الحروف لتكوين كلمة ${chosenWord.word}`,
          sequenceTarget: chars,
          sequencePool: poolTokens,
          displayWord: chosenWord.word,
          explanation: `الكلمة الصحيحة هي «${chosenWord.word}» (${chars.join(" + ")}).`,
        };
      }
      case "missing_letter": {
        const mc = letter.missingChallenge;
        const choices = shuffleArray([mc.targetForm, ...mc.distractors.slice(0, 3)]).map(
          (form, fIdx) => ({
            id: `form-${fIdx}-${form}`,
            label: form,
            isCorrect: form === mc.targetForm,
          }),
        );
        return {
          id: `${gameType}-${idx}-${letter.id}`,
          kind: gameType,
          targetLetter: letter,
          promptText: `اختر الشكل الصحيح للحرف الناقص (${mc.positionLabel}):`,
          speakText: `أكمل الكلمة: ${mc.fullWord}`,
          missingView: {
            prefix: mc.prefix,
            suffix: mc.suffix,
            positionLabel: mc.positionLabel,
            fullWord: mc.fullWord,
          },
          choices,
          explanation: `الشكل المناسب هنا هو (${mc.targetForm}) لتصبح الكلمة «${mc.fullWord}».`,
        };
      }
      case "similar_letters": {
        const similarPeers = getSimilarLettersFor(letter.id).filter((p) => p.id !== letter.id);
        const extraPeers = getDistinctDistractors(letter, 3);
        const combined = [...similarPeers, ...extraPeers]
          .filter((item, index, all) => all.findIndex((x) => x.id === item.id) === index)
          .slice(0, 3);
        const choices = shuffleArray([letter, ...combined]).map((item) => ({
          id: item.id,
          label: item.symbol,
          sublabel: item.name,
          isCorrect: item.id === letter.id,
        }));
        return {
          id: `${gameType}-${idx}-${letter.id}`,
          kind: gameType,
          targetLetter: letter,
          promptText: `ابحث عن حرف (${letter.name}) بين الحروف المتشابهة:`,
          speakText: `اختر حرف ${letter.name}`,
          choices,
          explanation: letter.similarHint,
        };
      }
      case "word_picture": {
        const distractors = getDistinctDistractors(letter, 3);
        const choices = shuffleArray([letter, ...distractors]).map((item) => ({
          id: item.id,
          label: item.exampleWord.meaning,
          illustration: item.exampleWord,
          isCorrect: item.id === letter.id,
        }));
        return {
          id: `${gameType}-${idx}-${letter.id}`,
          kind: gameType,
          targetLetter: letter,
          promptText: `اقرأ الكلمة ثم اختر صورتها: «${letter.exampleWord.word}»`,
          speakText: letter.exampleWord.word,
          displayWord: letter.exampleWord.word,
          choices,
          explanation: `هذه الصورة تعبّر عن كلمة «${letter.exampleWord.word}».`,
        };
      }
      case "build_syllables": {
        const candidateWord =
          [letter.exampleWord, ...letter.practiceWords].find((w) => w.syllables.length >= 2) ??
          letter.exampleWord;
        const decoySyllable = ARABIC_LETTERS.find((l) => l.id !== letter.id)?.madd.alif ?? "بَا";
        const poolTokens = shuffleArray(
          [...candidateWord.syllables, decoySyllable].map((token, sIdx) => ({
            uid: `syl-${idx}-${sIdx}-${token}`,
            token,
          })),
        );
        return {
          id: `${gameType}-${idx}-${letter.id}`,
          kind: gameType,
          targetLetter: letter,
          promptText: `ركّب المقاطع الصوتية لتكوين كلمة «${candidateWord.word}»:`,
          speakText: `ركب المقاطع لتكوين كلمة ${candidateWord.word}`,
          sequenceTarget: candidateWord.syllables,
          sequencePool: poolTokens,
          displayWord: candidateWord.word,
          explanation: `المقاطع المرتبطة هي: ${candidateWord.syllables.join(" + ")} = ${candidateWord.word}`,
        };
      }
      case "read_comprehension": {
        const choices = letter.reading.options.map((opt, oIdx) => ({
          id: `rc-${oIdx}`,
          label: opt,
          isCorrect: oIdx === letter.reading.correctIndex,
        }));
        return {
          id: `${gameType}-${idx}-${letter.id}`,
          kind: gameType,
          targetLetter: letter,
          readingPassage: letter.reading.sentence,
          promptText: letter.reading.question,
          speakText: `${letter.reading.sentence} ${letter.reading.question}`,
          choices: shuffleArray(choices),
          explanation: `الإجابة في الجملة: «${letter.reading.sentence}».`,
        };
      }
    }
  });
}

export function GamesArena({
  initialGame,
  initialLetter,
}: {
  initialGame?: GameType | undefined;
  initialLetter?: string | undefined;
}) {
  const [selectedLetterId, setSelectedLetterId] = useState<string>(
    initialLetter ? (findArabicLetter(initialLetter)?.id ?? "") : "",
  );
  const [activeGame, setActiveGame] = useState<GameType | null>(initialGame ?? null);
  const [questions, setQuestions] = useState<RoundQuestion[]>(() =>
    initialGame ? buildGameRound(initialGame, initialLetter) : [],
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [roundFinished, setRoundFinished] = useState(false);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ correct: boolean; message: string } | null>(null);
  const [slowSpeech, setSlowSpeech] = useState(false);
  const [noorState, setNoorState] = useState<NoorState>("idle");
  const [wrongStreak, setWrongStreak] = useState(0);
  const [show3DCompanion, setShow3DCompanion] = useState(false);

  // Sequence state for games 3 & 7
  const [placedTokens, setPlacedTokens] = useState<{ uid: string; token: string }[]>([]);
  const [draggedUid, setDraggedUid] = useState<string | null>(null);

  // Temporary local attempts history
  const [attempts, setAttempts] = useState<GameAttemptRecord[]>([]);
  const startedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    setAttempts(getGameAttempts());
    return () => {
      stopSpeaking();
    };
  }, []);

  const bestMap = useMemo(() => bestScoreByGame(attempts), [attempts]);

  function startGame(gameType: GameType) {
    stopSpeaking();
    const round = buildGameRound(gameType, selectedLetterId || null);
    setActiveGame(gameType);
    setQuestions(round);
    setCurrentIndex(0);
    setScore(0);
    setRoundFinished(false);
    setSelectedChoiceId(null);
    setFeedback(null);
    setPlacedTokens([]);
    setWrongStreak(0);
    setNoorState("greeting");
    playNoorReactionSound("greeting");
    startedAtRef.current = Date.now();
    const first = round[0];
    if (first) {
      void speakArabic(first.speakText, { rate: slowSpeech ? 0.65 : 0.85 });
    }
  }

  function exitGame() {
    stopSpeaking();
    setActiveGame(null);
    setRoundFinished(false);
    setFeedback(null);
    setNoorState("goodbye");
    playNoorReactionSound("goodbye");
  }

  const currentQuestion = questions[currentIndex];

  function finishRound(finalScore: number) {
    if (!activeGame) return;
    const durationSeconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    const saved = recordGameAttempt({
      game_type: activeGame,
      score: finalScore,
      max_score: questions.length || ROUND_LENGTH,
      duration_seconds: durationSeconds,
      letter_focus: selectedLetterId || null,
    });
    setAttempts((prev) => [saved, ...prev]);
    setRoundFinished(true);
    setNoorState("celebrate");
    playNoorReactionSound("celebrate");
  }

  function handleChoiceSelect(choiceId: string, isCorrect: boolean) {
    if (feedback || !currentQuestion) return;
    setSelectedChoiceId(choiceId);
    if (isCorrect) {
      const nextState: NoorState = score + 1 >= 3 ? "excited" : "happy";
      setScore((s) => s + 1);
      setWrongStreak(0);
      setNoorState(nextState);
      playNoorReactionSound(nextState);
      setFeedback({ correct: true, message: `أحسنت! ${currentQuestion.explanation}` });
      void speakArabic(`أحسنت! ${currentQuestion.explanation}`, { rate: slowSpeech ? 0.7 : 0.9 });
    } else {
      const nextStreak = wrongStreak + 1;
      const nextState: NoorState = nextStreak >= 2 ? "hint" : "incorrect";
      setWrongStreak(nextStreak);
      setNoorState(nextState);
      playNoorReactionSound(nextState);
      setFeedback({
        correct: false,
        message:
          nextStreak >= 2
            ? `تلميح من نور: ${currentQuestion.explanation}`
            : `محاولة جميلة! ${currentQuestion.explanation}`,
      });
      void speakArabic(currentQuestion.explanation, { rate: slowSpeech ? 0.7 : 0.9 });
    }
  }

  function addTokenToSequence(item: { uid: string; token: string }) {
    if (feedback || !currentQuestion?.sequenceTarget) return;
    if (placedTokens.some((p) => p.uid === item.uid)) return;
    if (placedTokens.length >= currentQuestion.sequenceTarget.length) return;
    setPlacedTokens((prev) => [...prev, item]);
    setNoorState("thinking");
  }

  function removeTokenFromSequence(uid: string) {
    if (feedback) return;
    setPlacedTokens((prev) => prev.filter((p) => p.uid !== uid));
  }

  function verifySequence() {
    if (feedback || !currentQuestion?.sequenceTarget) return;
    const expected = currentQuestion.sequenceTarget;
    const actual = placedTokens.map((p) => p.token);
    const isCorrect =
      actual.length === expected.length && expected.every((tok, idx) => actual[idx] === tok);
    if (isCorrect) {
      const nextState: NoorState = score + 1 >= 3 ? "excited" : "happy";
      setScore((s) => s + 1);
      setWrongStreak(0);
      setNoorState(nextState);
      playNoorReactionSound(nextState);
      setFeedback({ correct: true, message: `ممتاز! ${currentQuestion.explanation}` });
      void speakArabic(`ممتاز! ${currentQuestion.displayWord ?? ""}`, {
        rate: slowSpeech ? 0.7 : 0.9,
      });
    } else {
      const nextStreak = wrongStreak + 1;
      const nextState: NoorState = nextStreak >= 2 ? "hint" : "incorrect";
      setWrongStreak(nextStreak);
      setNoorState(nextState);
      playNoorReactionSound(nextState);
      setFeedback({
        correct: false,
        message:
          nextStreak >= 2
            ? `تلميح من نور: ${currentQuestion.explanation}`
            : `لنتعلّم معًا: ${currentQuestion.explanation}`,
      });
      void speakArabic(currentQuestion.explanation, { rate: slowSpeech ? 0.7 : 0.9 });
    }
  }

  function handleNextQuestion() {
    if (!currentQuestion) return;
    const nextIdx = currentIndex + 1;
    if (nextIdx >= questions.length) {
      finishRound(score);
      return;
    }
    setCurrentIndex(nextIdx);
    setSelectedChoiceId(null);
    setFeedback(null);
    setPlacedTokens([]);
    setNoorState("encouraging");
    const nextQ = questions[nextIdx];
    if (nextQ) {
      void speakArabic(nextQ.speakText, { rate: slowSpeech ? 0.65 : 0.85 });
    }
  }

  function handleClearHistory() {
    clearGameAttempts();
    setAttempts([]);
  }

  const activeDefinition = activeGame ? GAME_DEFINITIONS.find((g) => g.id === activeGame) : null;

  return (
    <div className="space-y-8">
      <NoticeBanner title="حفظ محلي مؤقت للتجربة فقط (game_attempts)">
        {GAME_STORAGE_DISCLAIMER}
      </NoticeBanner>

      {!activeGame ? (
        <>
          <Card className="overflow-hidden p-0">
            <div className="grid items-center gap-6 bg-gradient-hero md:grid-cols-[1.15fr_1fr]">
              <div className="p-6 sm:p-8">
                <p className="font-display text-sm font-bold text-primary">
                  ٨ ألعاب تفاعلية · صوت ونطق عربي
                </p>
                <h2 className="mt-2 font-display text-2xl font-extrabold text-foreground sm:text-3xl">
                  العب وتدرّب مع نور في جزيرة الألعاب!
                </h2>
                <p className="mt-2 text-muted-foreground">
                  اختر حرفًا للتركيز عليه أو العب بكل الحروف، وتدرّب على التمييز السمعي والبصري وتركيب
                  الكلمات والمقاطع.
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <label
                    htmlFor="game-letter-filter"
                    className="font-display text-sm font-bold text-foreground"
                  >
                    تركيز الحرف:
                  </label>
                  <select
                    id="game-letter-filter"
                    value={selectedLetterId}
                    onChange={(e) => setSelectedLetterId(e.target.value)}
                    className="min-h-11 rounded-full border-2 border-input bg-card px-4 font-display text-base font-bold text-foreground"
                  >
                    <option value="">كل الحروف العربية (متنوع)</option>
                    {ARABIC_LETTERS.map((l) => (
                      <option key={l.id} value={l.id}>
                        حرف {l.name} ({l.symbol})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="h-56 w-full md:h-72">
                <img
                  src={gameWorldArt}
                  alt="عالم ألعاب نور التفاعلية لتعلم الحروف العربية"
                  className="size-full object-cover"
                />
              </div>
            </div>
          </Card>

          <section aria-labelledby="games-list-title">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 id="games-list-title" className="text-2xl font-extrabold text-foreground">
                اختر لعبتك ({toArabicDigits(GAME_DEFINITIONS.length)} ألعاب)
              </h2>
              <p className="text-sm text-muted-foreground">{SPEECH_EVALUATION_NOTE}</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              {GAME_DEFINITIONS.map((game, index) => {
                const Icon = GAME_ICONS[game.id];
                const best = bestMap[game.id];
                return (
                  <Card
                    key={game.id}
                    className="flex flex-col justify-between gap-4 transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <div className="flex items-start gap-4">
                      <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-gold text-gold-foreground shadow-soft">
                        <Icon className="size-8" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-primary">
                          اللعبة {toArabicDigits(index + 1)} · {game.skillFocus}
                        </p>
                        <h3 className="mt-0.5 text-xl font-extrabold text-foreground">
                          {game.title}
                        </h3>
                        <p className="mt-1 text-sm text-muted-foreground">{game.description}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                      <span className="text-sm font-bold text-muted-foreground">
                        {best
                          ? `أفضل نتيجة محلية: ${toArabicDigits(best.score)} / ${toArabicDigits(best.max_score)}`
                          : "لم تُلعب بعد"}
                      </span>
                      <button
                        type="button"
                        onClick={() => startGame(game.id)}
                        className={cn(buttonStyles({ size: "sm" }), "whitespace-nowrap shrink-0")}
                      >
                        العب الآن
                      </button>
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="local-attempts-title">
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 id="local-attempts-title" className="text-xl font-extrabold text-foreground">
                    سجل المحاولات المحلية (game_attempts مؤقت)
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    يظهر آخر المحاولات المحفوظة على هذا الجهاز فقط — بدون نجوم رسمية.
                  </p>
                </div>
                {attempts.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    className={buttonStyles({ variant: "outline", size: "sm" })}
                  >
                    <Trash2 aria-hidden="true" />
                    مسح السجل المؤقت
                  </button>
                )}
              </div>

              {attempts.length === 0 ? (
                <p className="mt-4 rounded-2xl bg-muted px-4 py-4 text-center text-muted-foreground">
                  العب أي جولة أعلاه لتظهر نتيجتك هنا فورًا.
                </p>
              ) : (
                <ul className="mt-4 space-y-2">
                  {attempts.slice(0, 8).map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-secondary/50 px-4 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <span className="font-display font-bold text-foreground">
                          {item.game_title}
                        </span>
                        {item.letter_focus && (
                          <span className="ms-2 text-muted-foreground">
                            (تركيز: {findArabicLetter(item.letter_focus)?.name ?? item.letter_focus}
                            )
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-4 font-bold">
                        <span className="text-primary">
                          النتيجة: {toArabicDigits(item.score)} / {toArabicDigits(item.max_score)}
                        </span>
                        <span className="text-muted-foreground">
                          {toArabicDigits(item.duration_seconds)} ث
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </section>
        </>
      ) : roundFinished ? (
        <Card className="mx-auto max-w-2xl text-center">
          <div className="mx-auto flex size-20 items-center justify-center rounded-full bg-gradient-gold text-gold-foreground shadow-pop-gold">
            <Trophy className="size-10" aria-hidden="true" />
          </div>
          <h2 className="mt-5 text-3xl font-black text-foreground">
            أحسنت يا بطل! أنهيت {activeDefinition?.title}
          </h2>
          <p className="mt-3 text-2xl font-extrabold text-primary">
            نتيجتك: {toArabicDigits(score)} من {toArabicDigits(questions.length)}
          </p>
          <p className="mx-auto mt-3 max-w-lg rounded-2xl bg-accent px-4 py-3 text-sm font-bold text-accent-foreground">
            تم تسجيل النتيجة في السجل المحلي المؤقت فقط (لا تُمنح نجوم رسمية في هذا الطور).
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-4">
            <button
              type="button"
              onClick={() => startGame(activeGame)}
              className={buttonStyles({ size: "lg" })}
            >
              <RefreshCw aria-hidden="true" />
              العب مرة أخرى
            </button>
            <button
              type="button"
              onClick={exitGame}
              className={buttonStyles({ variant: "outline", size: "lg" })}
            >
              <ArrowRight aria-hidden="true" />
              اختيار لعبة أخرى
            </button>
          </div>
        </Card>
      ) : currentQuestion ? (
        <Card className="mx-auto max-w-3xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <button
              type="button"
              onClick={exitGame}
              className={buttonStyles({ variant: "soft", size: "sm" })}
            >
              <ArrowRight aria-hidden="true" />
              كل الألعاب
            </button>
            <div className="text-center">
              <p className="font-display text-lg font-extrabold text-foreground">
                {activeDefinition?.title}
              </p>
              <p className="text-sm font-bold text-primary">
                السؤال {toArabicDigits(currentIndex + 1)} من {toArabicDigits(questions.length)} ·
                النقاط: {toArabicDigits(score)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSlowSpeech((v) => !v)}
                aria-pressed={slowSpeech}
                className={buttonStyles({ variant: slowSpeech ? "gold" : "outline", size: "sm" })}
              >
                {slowSpeech ? "نطق بطيء" : "نطق عادي"}
              </button>
              <button
                type="button"
                onClick={() =>
                  void speakArabic(currentQuestion.speakText, { rate: slowSpeech ? 0.65 : 0.85 })
                }
                className={buttonStyles({ variant: "outline", size: "sm" })}
              >
                <Volume2 aria-hidden="true" />
                إعادة الاستماع
              </button>
            </div>
          </div>

          <div className="mt-4">
            <ProgressBar
              value={Math.round(((currentIndex + (feedback ? 1 : 0)) / questions.length) * 100)}
              label="تقدّم الجولة"
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-secondary/35 px-4 py-2.5">
            <div className="flex items-center gap-3">
              <Mascot
                state={noorState}
                className="size-16 shrink-0 rounded-2xl border-2 border-card"
              />
              <div>
                <p className="font-display text-sm font-bold text-primary">
                  تفاعل نور: {getNoorStateSpec(noorState).label}
                </p>
                <p className="text-xs text-muted-foreground">
                  {getNoorStateSpec(noorState).sampleSpeech}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={show3DCompanion}
                onClick={() => setShow3DCompanion((v) => !v)}
                className={buttonStyles({ variant: show3DCompanion ? "gold" : "soft", size: "sm" })}
              >
                {show3DCompanion ? "إخفاء العرض 3D" : "عرض تخطيطي 3D"}
              </button>
              <AudioControlsBar compact />
            </div>
          </div>

          {show3DCompanion && (
            <div className="mt-4">
              <Noor3DCharacter state={noorState} heightClassName="h-56" interactive={false} />
            </div>
          )}

          <div className="mt-6 space-y-6">
            {currentQuestion.readingPassage && (
              <div className="rounded-3xl bg-secondary/70 p-6 text-center">
                <p className="font-display text-2xl font-extrabold leading-relaxed text-foreground sm:text-3xl">
                  {currentQuestion.readingPassage}
                </p>
              </div>
            )}

            <div className="text-center">
              <h3 className="text-2xl font-extrabold text-foreground">
                {currentQuestion.promptText}
              </h3>
              {currentQuestion.kind === "letter_picture" && (
                <p className="mx-auto mt-3 inline-flex size-24 items-center justify-center rounded-3xl bg-gradient-primary font-display text-5xl font-black text-primary-foreground shadow-pop">
                  {currentQuestion.targetLetter.symbol}
                </p>
              )}
              {currentQuestion.kind === "word_picture" && currentQuestion.displayWord && (
                <p className="mt-3 font-display text-4xl font-black text-primary">
                  {currentQuestion.displayWord}
                </p>
              )}
            </div>

            {currentQuestion.kind === "listen_pick_letter" && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() =>
                    void speakArabic(currentQuestion.speakText, { rate: slowSpeech ? 0.65 : 0.85 })
                  }
                  className={buttonStyles({ variant: "gold", size: "lg" })}
                >
                  <Volume2 className="size-7" aria-hidden="true" />
                  اضغط للاستماع إلى الحرف
                </button>
              </div>
            )}

            {currentQuestion.missingView && (
              <div className="flex flex-col items-center gap-4">
                <LetterIllustration
                  kind={currentQuestion.targetLetter.exampleWord.illustrationKey}
                  alt={currentQuestion.targetLetter.exampleWord.imageAlt}
                  className="size-28"
                />
                <div
                  dir="rtl"
                  className="inline-flex items-center gap-1 rounded-3xl bg-secondary px-8 py-4 font-display text-4xl font-black text-foreground"
                >
                  <span>{currentQuestion.missingView.prefix}</span>
                  <span className="inline-flex min-w-16 items-center justify-center rounded-2xl border-2 border-dashed border-primary bg-card px-3 py-1 text-primary">
                    {feedback ? currentQuestion.targetLetter.missingChallenge.targetForm : "؟"}
                  </span>
                  <span>{currentQuestion.missingView.suffix}</span>
                </div>
              </div>
            )}

            {/* Choice-based games (1, 2, 4, 5, 6, 8) */}
            {currentQuestion.choices && (
              <div
                className={cn(
                  "grid gap-4",
                  currentQuestion.choices.length === 3 ? "sm:grid-cols-3" : "grid-cols-2",
                )}
              >
                {currentQuestion.choices.map((choice) => {
                  const isPicked = selectedChoiceId === choice.id;
                  const showRight = feedback && choice.isCorrect;
                  const showWrong = feedback && isPicked && !choice.isCorrect;
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      disabled={Boolean(feedback)}
                      onClick={() => handleChoiceSelect(choice.id, choice.isCorrect)}
                      className={cn(
                        "flex min-h-24 flex-col items-center justify-center gap-2 rounded-3xl border-2 bg-card p-4 text-center shadow-soft transition-transform hover:-translate-y-0.5 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                        !feedback && "border-border hover:border-primary",
                        showRight && "border-success bg-success/15",
                        showWrong && "border-destructive bg-destructive/15",
                      )}
                    >
                      {choice.illustration ? (
                        <LetterIllustration
                          kind={choice.illustration.illustrationKey}
                          alt={choice.illustration.imageAlt}
                          className="size-28 sm:size-32"
                        />
                      ) : (
                        <span className="font-display text-3xl font-black text-foreground sm:text-4xl">
                          {choice.label}
                        </span>
                      )}
                      {choice.sublabel && (
                        <span className="text-sm font-bold text-muted-foreground">
                          {choice.sublabel}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Sequence assembly games (3 & 7) */}
            {currentQuestion.sequenceTarget && currentQuestion.sequencePool && (
              <div className="space-y-5">
                {currentQuestion.kind === "build_syllables" && (
                  <div className="flex justify-center">
                    <LetterIllustration
                      kind={currentQuestion.targetLetter.exampleWord.illustrationKey}
                      alt={currentQuestion.targetLetter.exampleWord.imageAlt}
                      className="size-28"
                    />
                  </div>
                )}

                <div
                  aria-label="منطقة ترتيب الكلمة"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (!draggedUid) return;
                    const found = currentQuestion.sequencePool?.find((p) => p.uid === draggedUid);
                    if (found) addTokenToSequence(found);
                    setDraggedUid(null);
                  }}
                  className="flex min-h-24 flex-wrap items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-primary/50 bg-secondary/40 p-4"
                >
                  {currentQuestion.sequenceTarget.map((_, slotIdx) => {
                    const placed = placedTokens[slotIdx];
                    return placed ? (
                      <button
                        key={placed.uid}
                        type="button"
                        disabled={Boolean(feedback)}
                        onClick={() => removeTokenFromSequence(placed.uid)}
                        className="min-h-16 min-w-16 rounded-2xl bg-gradient-primary px-5 font-display text-2xl font-black text-primary-foreground shadow-pop"
                      >
                        {placed.token}
                      </button>
                    ) : (
                      <span
                        key={slotIdx}
                        className="flex min-h-16 min-w-16 items-center justify-center rounded-2xl border-2 border-dashed border-border bg-card px-4 font-display text-lg font-bold text-muted-foreground"
                      >
                        {toArabicDigits(slotIdx + 1)}
                      </span>
                    );
                  })}
                </div>

                <div className="flex flex-wrap justify-center gap-3">
                  {currentQuestion.sequencePool.map((item) => {
                    const used = placedTokens.some((p) => p.uid === item.uid);
                    return (
                      <button
                        key={item.uid}
                        type="button"
                        draggable={!used && !feedback}
                        onDragStart={() => setDraggedUid(item.uid)}
                        onDragEnd={() => setDraggedUid(null)}
                        disabled={used || Boolean(feedback)}
                        onClick={() => addTokenToSequence(item)}
                        className={cn(
                          "min-h-16 min-w-16 cursor-grab rounded-2xl border-2 border-border bg-card px-5 font-display text-2xl font-black text-foreground shadow-soft transition-transform hover:-translate-y-0.5 active:cursor-grabbing disabled:opacity-35",
                        )}
                      >
                        {item.token}
                      </button>
                    );
                  })}
                </div>

                {!feedback && (
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setPlacedTokens([])}
                      disabled={placedTokens.length === 0}
                      className={buttonStyles({ variant: "outline", size: "md" })}
                    >
                      <RotateCcw aria-hidden="true" />
                      إعادة الترتيب
                    </button>
                    <button
                      type="button"
                      onClick={verifySequence}
                      disabled={placedTokens.length !== currentQuestion.sequenceTarget.length}
                      className={buttonStyles({ size: "md" })}
                    >
                      تحقّق من الإجابة
                    </button>
                  </div>
                )}
              </div>
            )}

            {feedback && (
              <div
                role="status"
                className={cn(
                  "flex flex-col items-center justify-between gap-4 rounded-3xl border-2 p-5 sm:flex-row",
                  feedback.correct
                    ? "border-success bg-success/10 text-foreground"
                    : "border-gold bg-accent text-accent-foreground",
                )}
              >
                <div className="flex items-center gap-3">
                  {feedback.correct ? (
                    <CheckCircle2 className="size-8 shrink-0 text-success" aria-hidden="true" />
                  ) : (
                    <XCircle className="size-8 shrink-0 text-destructive" aria-hidden="true" />
                  )}
                  <p className="font-display text-lg font-bold">{feedback.message}</p>
                </div>
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className={cn(buttonStyles({ variant: "gold", size: "md" }), "shrink-0")}
                >
                  {currentIndex + 1 >= questions.length ? "عرض النتيجة" : "السؤال التالي"}
                </button>
              </div>
            )}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
