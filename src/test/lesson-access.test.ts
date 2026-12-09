import { describe, expect, it } from "vitest";

import { adjacentLessonIds, findLesson, isLessonLocked } from "@/lib/lesson-access";
import { lessons } from "@/lib/placeholder-data";

describe("lesson access", () => {
  it("treats every lesson after the current one as locked", () => {
    expect(lessons.filter(isLessonLocked).map((lesson) => lesson.id)).toEqual(["4", "5", "6"]);
  });

  it("finds a lesson by id and nothing for an unknown id", () => {
    expect(findLesson("3")?.title).toBe("الدرس التجريبي ٣");
    expect(findLesson("99")).toBeUndefined();
  });

  it("never offers a locked lesson as the next lesson", () => {
    expect(adjacentLessonIds("1")).toEqual({ previousId: null, nextId: "2" });
    expect(adjacentLessonIds("2")).toEqual({ previousId: "1", nextId: "3" });
    expect(adjacentLessonIds("3").nextId).toBeNull();
  });

  it("returns no neighbours for an unknown lesson", () => {
    expect(adjacentLessonIds("99")).toEqual({ previousId: null, nextId: null });
  });
});
