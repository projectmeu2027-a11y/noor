/*
 * Structure of the official textbook «العربية لغتي – الصف الأول – الفصل الدراسي الأول»
 * (المركز الوطني لتطوير المناهج والتقويم، الطبعة الثانية).
 *
 * Source: the book's table of contents (pages 3–4 of the PDF). Only unit titles,
 * lesson titles and their printed page numbers live here. Target words, reading
 * texts, questions and learning goals are NOT in this file: they stay empty until
 * they are entered from the book itself. Nothing here is invented.
 *
 * This module is not connected to the database or to any page yet.
 */

export type CurriculumItemKind =
  | "listening" // أستمع بانتباه وتركيز
  | "speaking" // أتحدث بطلاقة
  | "letter" // حرف هجائي
  | "madd" // حروف المد
  | "tanween" // التنوين
  | "harakat" // الحركات والسكون
  | "anthem"; // أنشودة

/** `awaiting-source`: the official content of this item has not been entered yet. */
export type CurriculumContentStatus = "awaiting-source" | "entered";

export interface CurriculumItem {
  id: string;
  unitId: string;
  /** Position inside the unit, following the book's table of contents. */
  order: number;
  kind: CurriculumItemKind;
  /** Ordinal label as printed, for example «الدرس الأول». Empty for anthems and the harakat section. */
  label: string;
  /** Title as printed, without the label. */
  title: string;
  /** The letter(s) taught, only for kind "letter" and "madd". */
  letters: string[];
  /** Page number printed in the table of contents. */
  page: number;
  contentStatus: CurriculumContentStatus;
}

export interface CurriculumUnit {
  id: string;
  order: number;
  title: string;
  /** First page of the unit, taken from its first item. */
  firstPage: number;
  items: CurriculumItem[];
}

type Row = readonly [
  kind: CurriculumItemKind,
  label: string,
  title: string,
  letters: string,
  page: number,
];

const LISTEN = "أستمع بانتباه وتركيز";
const SPEAK = "أتحدث بطلاقة";

function buildUnit(id: string, order: number, title: string, rows: readonly Row[]): CurriculumUnit {
  const items: CurriculumItem[] = rows.map(([kind, label, itemTitle, letters, page], index) => ({
    id: `${id}-i${index + 1}`,
    unitId: id,
    order: index + 1,
    kind,
    label,
    title: itemTitle,
    letters: letters ? letters.split(" ") : [],
    page,
    contentStatus: "awaiting-source",
  }));
  return { id, order, title, firstPage: items[0]?.page ?? 0, items };
}

/**
 * Letter IDs covered in Unit 1 («أسرتي») in textbook order:
 * حرف المد الألف (ا / ى)، الواو (و)، الياء (ي)، الباء (ب)، الميم (م).
 */
export const UNIT_1_LETTER_IDS = ["alef", "waw", "ya", "ba", "mim"] as const;

export const curriculumUnits: CurriculumUnit[] = [
  buildUnit("u1", 1, "أسرتي", [
    ["listening", "الدرس الأول", LISTEN, "", 8],
    ["speaking", "الدرس الثاني", SPEAK, "", 10],
    ["madd", "الدرس الثالث", "حرف المد الألف", "ا ى", 12],
    ["madd", "الدرس الرابع", "حرف المد الواو", "و", 14],
    ["madd", "الدرس الخامس", "حرف المد الياء", "ي", 16],
    ["anthem", "", "أنشودة: أسرتي", "", 18],
    ["harakat", "", "الحركات والسكون", "", 19],
    ["letter", "الدرس السادس", "حرف الباء", "ب", 20],
    ["letter", "الدرس السابع", "حرف الميم", "م", 24],
  ]),
];

/** Every item of the book in reading order. */
export function allCurriculumItems(): CurriculumItem[] {
  return curriculumUnits.flatMap((unit) => unit.items);
}

export function findCurriculumUnit(unitId: string): CurriculumUnit | undefined {
  return curriculumUnits.find((unit) => unit.id === unitId);
}

export function findCurriculumItem(itemId: string): CurriculumItem | undefined {
  return allCurriculumItems().find((item) => item.id === itemId);
}

/** Items of the book that teach a letter, in the book's order. */
export function letterItems(): CurriculumItem[] {
  return allCurriculumItems().filter((item) => item.kind === "letter");
}

/** Items whose official content has not been entered from the book yet. */
export function itemsAwaitingSource(): CurriculumItem[] {
  return allCurriculumItems().filter((item) => item.contentStatus === "awaiting-source");
}
