/*
 * Placeholder content only. Nothing here comes from the official textbook:
 * real lessons, questions and activities replace this file's data later.
 */

export type LessonStatus = "completed" | "current" | "locked";

export interface PlaceholderLesson {
  id: string;
  title: string;
  unit: string;
  status: LessonStatus;
  progress: number;
  stars: number;
}

export const lessons: PlaceholderLesson[] = [
  { id: "1", title: "الدرس التجريبي ١", unit: "الوحدة التجريبية ١", status: "completed", progress: 100, stars: 3 },
  { id: "2", title: "الدرس التجريبي ٢", unit: "الوحدة التجريبية ١", status: "completed", progress: 100, stars: 2 },
  { id: "3", title: "الدرس التجريبي ٣", unit: "الوحدة التجريبية ١", status: "current", progress: 40, stars: 0 },
  { id: "4", title: "الدرس التجريبي ٤", unit: "الوحدة التجريبية ٢", status: "locked", progress: 0, stars: 0 },
  { id: "5", title: "الدرس التجريبي ٥", unit: "الوحدة التجريبية ٢", status: "locked", progress: 0, stars: 0 },
  { id: "6", title: "الدرس التجريبي ٦", unit: "الوحدة التجريبية ٢", status: "locked", progress: 0, stars: 0 },
];

export const sampleChild = {
  name: "اسم الطفل",
  stars: 5,
  completedLessons: 2,
  totalLessons: lessons.length,
  overallProgress: 40,
  currentLessonId: "3",
};

export interface PlaceholderGame {
  id: string;
  title: string;
  description: string;
  icon: "puzzle" | "shapes" | "target" | "layers";
}

export const games: PlaceholderGame[] = [
  { id: "match", title: "لعبة المطابقة", description: "وصف تجريبي: طابق بين العناصر المتشابهة.", icon: "puzzle" },
  { id: "order", title: "لعبة الترتيب", description: "وصف تجريبي: رتّب العناصر بالشكل الصحيح.", icon: "shapes" },
  { id: "catch", title: "لعبة الالتقاط", description: "وصف تجريبي: التقط العنصر المطلوب.", icon: "target" },
  { id: "memory", title: "لعبة الذاكرة", description: "وصف تجريبي: تذكّر أماكن البطاقات.", icon: "layers" },
];

export const quizzes = [
  { id: "q1", title: "الاختبار التجريبي ١", questions: 5, result: "٤ من ٥", status: "completed" as const },
  { id: "q2", title: "الاختبار التجريبي ٢", questions: 5, result: "٣ من ٥", status: "completed" as const },
  { id: "q3", title: "الاختبار التجريبي ٣", questions: 5, result: "—", status: "available" as const },
];

export const achievements = [
  { id: "a1", title: "إنجاز تجريبي ١", earned: true },
  { id: "a2", title: "إنجاز تجريبي ٢", earned: true },
  { id: "a3", title: "إنجاز تجريبي ٣", earned: false },
  { id: "a4", title: "إنجاز تجريبي ٤", earned: false },
];

export const recommendations = [
  "توصية تجريبية: خصّص وقتًا قصيرًا يوميًّا للقراءة مع طفلك.",
  "توصية تجريبية: راجع مع طفلك الدرس الأخير قبل الانتقال إلى الدرس التالي.",
  "توصية تجريبية: شجّع طفلك على إعادة الاختبار لتحسين نتيجته.",
];

export const adminData = {
  lessons: lessons.map((l) => ({ id: l.id, name: l.title, detail: l.unit, state: "مسودة" })),
  questions: [
    { id: "1", name: "سؤال تجريبي ١", detail: "اختيار من متعدد", state: "مسودة" },
    { id: "2", name: "سؤال تجريبي ٢", detail: "اختيار من متعدد", state: "مسودة" },
    { id: "3", name: "سؤال تجريبي ٣", detail: "صح أو خطأ", state: "مسودة" },
  ],
  activities: games.map((g) => ({ id: g.id, name: g.title, detail: "لعبة تعليمية", state: "قيد الإعداد" })),
  users: [
    { id: "1", name: "مستخدم تجريبي ١", detail: "طفل", state: "تجريبي" },
    { id: "2", name: "مستخدم تجريبي ٢", detail: "ولي أمر", state: "تجريبي" },
    { id: "3", name: "مستخدم تجريبي ٣", detail: "مشرف", state: "تجريبي" },
  ],
};

/** Sections inside a lesson page. Real audio, text and exercises replace these later. */
export const lessonSections = [
  { key: "listen", title: "أستمع", text: "هنا يُضاف تسجيل صوتي لنص الدرس." },
  { key: "read", title: "أقرأ", text: "هنا يُضاف نص الدرس من الكتاب الرسمي." },
  { key: "practice", title: "أتدرّب", text: "هنا تُضاف تدريبات الدرس وأنشطته." },
] as const;

/** One sample question so the quiz page can show its shape before the real bank exists. */
export const sampleQuestion = {
  prompt: "نص السؤال التجريبي يظهر هنا",
  options: ["الخيار الأول", "الخيار الثاني", "الخيار الثالث", "الخيار الرابع"],
};

/** Fixed conversation examples for the assistant page; not real replies. */
export const assistantMessages = [
  { from: "noor", text: "رسالة تجريبية من نور تظهر هنا." },
  { from: "child", text: "رسالة تجريبية من الطفل تظهر هنا." },
  { from: "noor", text: "ردّ تجريبي آخر من نور يظهر هنا." },
] as const;
