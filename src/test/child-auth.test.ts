import { describe, expect, it } from "vitest";

import { childEmailForUsername, isValidChildUsername, normalizeChildUsername, safeInternalPath } from "@/lib/child-auth";

describe("child account identifiers", () => {
  it("normalizes a child username before creating its login", () => {
    expect(normalizeChildUsername("  Child.One ")).toBe("child.one");
  });

  it("accepts only email-safe usernames between 3 and 24 characters", () => {
    expect(isValidChildUsername("child-1")).toBe(true);
    expect(isValidChildUsername("طفل")).toBe(false);
    expect(isValidChildUsername("ab")).toBe(false);
  });

  it("derives the same synthetic email for the same username", () => {
    expect(childEmailForUsername(" Child.One ")).toBe("child.one@child.noor.local");
  });
});

describe("post-login redirects", () => {
  it("accepts an internal destination", () => {
    expect(safeInternalPath("/parent")).toBe("/parent");
  });

  it("rejects external and protocol-relative destinations", () => {
    expect(safeInternalPath("https://example.com")).toBeUndefined();
    expect(safeInternalPath("//example.com")).toBeUndefined();
  });
});
