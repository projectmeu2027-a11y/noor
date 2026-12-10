import { lessons, type PlaceholderLesson } from "./placeholder-data";

/** Live learning uses persisted completion, never the sample's status. */
export function canOpenPersistedLesson(lessonId: string, orderedIds: string[], completedIds: Set<string>): boolean {
  const index = orderedIds.indexOf(lessonId);
  return index >= 0 && orderedIds.slice(0, index).every((id) => completedIds.has(id));
}

/** The lesson with this id, or undefined when no lesson has it. */
export function findLesson(lessonId: string): PlaceholderLesson | undefined {
  return lessons.find((lesson) => lesson.id === lessonId);
}

/** A locked lesson is not open to the student yet. */
export function isLessonLocked(lesson: PlaceholderLesson): boolean {
  return lesson.status === "locked";
}

/**
 * The previous and next lessons a student can actually open. Locked lessons are
 * skipped so a "next lesson" link never leads to a page the student cannot use.
 */
export function adjacentLessonIds(lessonId: string): {
  previousId: string | null;
  nextId: string | null;
} {
  const index = lessons.findIndex((lesson) => lesson.id === lessonId);
  if (index === -1) return { previousId: null, nextId: null };

  let previousId: string | null = null;
  for (let i = index - 1; i >= 0; i -= 1) {
    const candidate = lessons[i];
    if (candidate && !isLessonLocked(candidate)) {
      previousId = candidate.id;
      break;
    }
  }

  let nextId: string | null = null;
  for (let i = index + 1; i < lessons.length; i += 1) {
    const candidate = lessons[i];
    if (candidate && !isLessonLocked(candidate)) {
      nextId = candidate.id;
      break;
    }
  }

  return { previousId, nextId };
}
