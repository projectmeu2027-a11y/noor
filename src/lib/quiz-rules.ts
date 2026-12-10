export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctOptionIndex: number;
}

/** Only explicit, complete answers to the exact question set may be scored. */
export function gradeQuiz(questions: QuizQuestion[], answers: Array<{ questionId: string; optionIndex: number }>) {
  if (!questions.length || answers.length !== questions.length) throw new Error("أجب عن جميع الأسئلة.");
  const byId = new Map(answers.map((answer) => [answer.questionId, answer.optionIndex]));
  if (byId.size !== answers.length) throw new Error("إجابات مكررة.");
  const review = questions.map((question) => {
    const selected = byId.get(question.id);
    if (selected === undefined || !Number.isInteger(selected) || selected < 0 || selected >= question.options.length) {
      throw new Error("إجابة غير صالحة.");
    }
    return { id: question.id, prompt: question.prompt, selected: question.options[selected]!, correct: question.options[question.correctOptionIndex]!, isCorrect: selected === question.correctOptionIndex };
  });
  return { score: review.filter((answer) => answer.isCorrect).length, maxScore: questions.length, review };
}

export function parseQuizQuestions(rows: Array<{ id: string; prompt: string; options: unknown; correct_option_index: number }>): QuizQuestion[] {
  return rows.map((row) => {
    if (!Array.isArray(row.options) || row.options.length < 2 || !row.options.every((option): option is string => typeof option === "string") || !Number.isInteger(row.correct_option_index) || row.correct_option_index < 0 || row.correct_option_index >= row.options.length) {
      throw new Error("أسئلة هذا الاختبار تحتاج مراجعة من الإدارة.");
    }
    return { id: row.id, prompt: row.prompt, options: row.options, correctOptionIndex: row.correct_option_index };
  });
}

export function publicQuizQuestions(questions: QuizQuestion[]) {
  return questions.map(({ id, prompt, options }) => ({ id, prompt, options }));
}