import { describe, expect, it } from "vitest";

import { adjacentLessonIds, findLesson, isLessonLocked } from "@/lib/lesson-access";
import { lessons } from "@/lib/placeholder-data";

describe("lesson access (Unit 1 preview)", () => {
  it("contains only the 3 Unit 1 preview lessons and no Unit 2 locked lessons", () => {
    expect(lessons.map((lesson) => lesson.id)).toEqual(["1", "2", "3"]);
    expect(lessons.filter(isLessonLocked)).toEqual([]);
  });

  it("finds a lesson by id and nothing for an unknown id", () => {
    expect(findLesson("3")?.title).toBe("الدرس التجريبي ٣");
    expect(findLesson("4")).toBeUndefined();
    expect(findLesson("99")).toBeUndefined();
  });

  it("returns valid open neighbours inside Unit 1 preview", () => {
    expect(adjacentLessonIds("1")).toEqual({ previousId: null, nextId: "2" });
    expect(adjacentLessonIds("2")).toEqual({ previousId: "1", nextId: "3" });
    expect(adjacentLessonIds("3").nextId).toBeNull();
  });

  it("returns no neighbours for an unknown lesson", () => {
    expect(adjacentLessonIds("99")).toEqual({ previousId: null, nextId: null });
  });
});
