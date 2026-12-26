import { describe, expect, it } from "vitest";

import {
  allCurriculumItems,
  curriculumUnits,
  findCurriculumItem,
  findCurriculumUnit,
  itemsAwaitingSource,
  letterItems,
  UNIT_1_LETTER_IDS,
} from "@/lib/curriculum";

describe("Unit 1 textbook structure («أسرتي»)", () => {
  it("contains only Unit 1 («أسرتي») in the final delivery scope", () => {
    expect(curriculumUnits).toHaveLength(1);
    expect(curriculumUnits[0]?.title).toBe("أسرتي");
    expect(UNIT_1_LETTER_IDS).toEqual(["alef", "waw", "ya", "ba", "mim"]);
  });

  it("lists all 9 items of Unit 1 table of contents", () => {
    expect(allCurriculumItems()).toHaveLength(9);
  });

  it("keeps printed page numbers strictly increasing inside Unit 1", () => {
    const pages = allCurriculumItems().map((item) => item.page);
    expect(pages).toEqual([8, 10, 12, 14, 16, 18, 19, 20, 24]);
    expect(curriculumUnits[0]?.firstPage).toBe(8);
  });

  it("gives every item a unique id and a position that matches Unit 1", () => {
    const ids = allCurriculumItems().map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const unit of curriculumUnits) {
      unit.items.forEach((item, index) => {
        expect(item.unitId).toBe(unit.id);
        expect(item.order).toBe(index + 1);
      });
    }
  });

  it("names the letters on letter and madd items in Unit 1 only", () => {
    for (const item of allCurriculumItems()) {
      const teachesLetters = item.kind === "letter" || item.kind === "madd";
      expect(item.letters.length > 0).toBe(teachesLetters);
    }
    expect(letterItems().map((item) => item.letters[0])).toEqual(["ب", "م"]);
  });

  it("does not claim any official textbook passages have been entered yet", () => {
    expect(itemsAwaitingSource()).toHaveLength(9);
  });

  it("finds Unit 1 items by id and nothing for removed units", () => {
    expect(findCurriculumUnit("u1")?.title).toBe("أسرتي");
    expect(findCurriculumItem("u1-i8")?.letters).toEqual(["ب"]);
    expect(findCurriculumItem("u1-i9")?.letters).toEqual(["م"]);
    expect(findCurriculumUnit("u2")).toBeUndefined();
    expect(findCurriculumItem("u9-i1")).toBeUndefined();
  });
});
