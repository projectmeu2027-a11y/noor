import { describe, expect, it } from "vitest";

import {
  allCurriculumItems,
  curriculumUnits,
  findCurriculumItem,
  findCurriculumUnit,
  itemsAwaitingSource,
  letterItems,
} from "@/lib/curriculum";

describe("textbook structure", () => {
  it("has the five units in the book's order", () => {
    expect(curriculumUnits.map((unit) => unit.title)).toEqual([
      "أسرتي",
      "أنا أحب وطني",
      "أحب النظافة",
      "رسومي المتحركة",
      "لعبتي المفضلة",
    ]);
  });

  it("lists every item of the table of contents", () => {
    expect(curriculumUnits.map((unit) => unit.items.length)).toEqual([9, 9, 9, 9, 8]);
    expect(allCurriculumItems()).toHaveLength(44);
  });

  it("keeps printed page numbers strictly increasing through the whole book", () => {
    const pages = allCurriculumItems().map((item) => item.page);
    pages.forEach((page, index) => {
      if (index > 0) expect(page).toBeGreaterThan(pages[index - 1] ?? 0);
    });
    expect(curriculumUnits.map((unit) => unit.firstPage)).toEqual([8, 32, 66, 100, 134]);
  });

  it("gives every item a unique id and a position that matches its unit", () => {
    const ids = allCurriculumItems().map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const unit of curriculumUnits) {
      unit.items.forEach((item, index) => {
        expect(item.unitId).toBe(unit.id);
        expect(item.order).toBe(index + 1);
      });
    }
  });

  it("names the letter on every letter and madd item and on nothing else", () => {
    for (const item of allCurriculumItems()) {
      const teachesLetters = item.kind === "letter" || item.kind === "madd";
      expect(item.letters.length > 0).toBe(teachesLetters);
    }
    expect(letterItems().map((item) => item.letters[0])).toEqual([
      "ب",
      "م",
      "ل",
      "د",
      "ن",
      "ر",
      "س",
      "ف",
      "ص",
      "ق",
      "ح",
      "ز",
      "ت",
      "ة",
      "ش",
      "ط",
      "ج",
      "ض",
      "ع",
      "ك",
      "و",
      "ي",
    ]);
  });

  it("does not claim any official content has been entered yet", () => {
    expect(itemsAwaitingSource()).toHaveLength(allCurriculumItems().length);
  });

  it("finds units and items by id and nothing for unknown ids", () => {
    expect(findCurriculumUnit("u4")?.title).toBe("رسومي المتحركة");
    expect(findCurriculumItem("u1-i8")?.letters).toEqual(["ب"]);
    expect(findCurriculumUnit("u9")).toBeUndefined();
    expect(findCurriculumItem("u9-i1")).toBeUndefined();
  });
});
