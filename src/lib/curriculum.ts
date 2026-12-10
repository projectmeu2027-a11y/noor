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
  buildUnit("u2", 2, "أنا أحب وطني", [
    ["listening", "الدرس الأول", LISTEN, "", 32],
    ["speaking", "الدرس الثاني", SPEAK, "", 34],
    ["letter", "الدرس الثالث", "حرف اللام", "ل", 35],
    ["letter", "الدرس الرابع", "حرف الدال", "د", 40],
    ["letter", "الدرس الخامس", "حرف النون", "ن", 45],
    ["anthem", "", "أنشودة: وطني", "", 50],
    ["tanween", "الدرس السادس", "تنوين الضم", "", 51],
    ["letter", "الدرس السابع", "حرف الراء", "ر", 53],
    ["letter", "الدرس الثامن", "حرف السين", "س", 58],
  ]),
  buildUnit("u3", 3, "أحب النظافة", [
    ["listening", "الدرس الأول", LISTEN, "", 66],
    ["speaking", "الدرس الثاني", SPEAK, "", 68],
    ["letter", "الدرس الثالث", "حرف الفاء", "ف", 69],
    ["letter", "الدرس الرابع", "حرف الصاد", "ص", 74],
    ["letter", "الدرس الخامس", "حرف القاف", "ق", 79],
    ["anthem", "", "أنشودة: الفتى النظيف", "", 84],
    ["tanween", "الدرس السادس", "تنوين الكسر", "", 85],
    ["letter", "الدرس السابع", "حرف الحاء", "ح", 87],
    ["letter", "الدرس الثامن", "حرف الزاي", "ز", 92],
  ]),
  buildUnit("u4", 4, "رسومي المتحركة", [
    ["listening", "الدرس الأول", LISTEN, "", 100],
    ["speaking", "الدرس الثاني", SPEAK, "", 102],
    ["letter", "الدرس الثالث 1", "حرف التاء", "ت", 103],
    ["letter", "الدرس الثالث 2", "حرف التاء المربوطة", "ة", 108],
    ["letter", "الدرس الرابع", "حرف الشين", "ش", 112],
    ["anthem", "", "أنشودة: فيلم الكرتون", "", 117],
    ["tanween", "الدرس الخامس", "تنوين الفتح", "", 118],
    ["letter", "الدرس السادس", "حرف الطاء", "ط", 120],
    ["letter", "الدرس السابع", "حرف الجيم", "ج", 125],
  ]),
  buildUnit("u5", 5, "لعبتي المفضلة", [
    ["listening", "الدرس الأول", LISTEN, "", 134],
    ["speaking", "الدرس الثاني", SPEAK, "", 136],
    ["letter", "الدرس الثالث", "حرف الضاد", "ض", 137],
    ["letter", "الدرس الرابع", "حرف العين", "ع", 142],
    ["letter", "الدرس الخامس", "حرف الكاف", "ك", 147],
    ["anthem", "", "أنشودة: لعبتي بطوطة", "", 152],
    ["letter", "الدرس السادس", "حرف الواو", "و", 153],
    ["letter", "الدرس السابع", "حرف الياء", "ي", 155],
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
