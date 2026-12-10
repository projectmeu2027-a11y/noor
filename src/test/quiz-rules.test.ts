import { describe, expect, it } from "vitest";
import { gradeQuiz, parseQuizQuestions, publicQuizQuestions } from "@/lib/quiz-rules";
import { canOpenPersistedLesson } from "@/lib/lesson-access";

const questions = [
  { id: "a", prompt: "a", options: ["one", "two"], correctOptionIndex: 0 },
  { id: "b", prompt: "b", options: ["one", "two"], correctOptionIndex: 1 },
];

describe("quiz scoring and privacy", () => {
  it("counts correct and incorrect answers on the server", () => {
    const grade = gradeQuiz(questions, [{ questionId: "a", optionIndex: 0 }, { questionId: "b", optionIndex: 0 }]);
    expect(grade.score).toBe(1);
    expect(grade.maxScore).toBe(2);
    expect(grade.review[1]?.isCorrect).toBe(false);
  });
  it("rejects missing answers", () => {
    expect(() => gradeQuiz(questions, [{ questionId: "a", optionIndex: 0 }])).toThrow();
  });
  it("rejects duplicated questions", () => {
    expect(() => gradeQuiz(questions, [{ questionId: "a", optionIndex: 0 }, { questionId: "a", optionIndex: 1 }])).toThrow();
  });
  it("rejects an answer outside the question's options", () => {
    expect(() => gradeQuiz(questions, [{ questionId: "a", optionIndex: 2 }, { questionId: "b", optionIndex: 1 }])).toThrow();
  });
  it("rejects a foreign question ID", () => {
    expect(() => gradeQuiz(questions, [{ questionId: "foreign", optionIndex: 0 }, { questionId: "b", optionIndex: 1 }])).toThrow();
  });
  it("never sends the answer key in questions before submission", () => {
    expect(publicQuizQuestions(questions).every((question) => !("correctOptionIndex" in question))).toBe(true);
  });
  it("rejects corrupt content rather than inventing a replacement", () => {
    expect(() => parseQuizQuestions([{ id: "a", prompt: "a", options: ["one", 2], correct_option_index: 0 }])).toThrow();
  });
});

describe("persisted prerequisites", () => {
  it("opens the first lesson without fabricated progress", () => expect(canOpenPersistedLesson("a", ["a", "b"], new Set())).toBe(true));
  it("blocks later content until all previous lessons are completed", () => expect(canOpenPersistedLesson("c", ["a", "b", "c"], new Set(["a"]))).toBe(false));
  it("opens the next lesson using stored completion", () => expect(canOpenPersistedLesson("b", ["a", "b"], new Set(["a"]))).toBe(true));
  it("blocks unknown lessons", () => expect(canOpenPersistedLesson("unknown", ["a"], new Set(["a"]))).toBe(false));
});