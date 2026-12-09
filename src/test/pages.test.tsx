import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderAt } from "./render-at";

describe("locked lessons", () => {
  it("does not open a locked lesson from its direct address", async () => {
    renderAt("/lessons/4");

    expect(await screen.findByText("هذا الدرس مقفل")).toBeInTheDocument();
    expect(screen.queryByText("الدرس التجريبي ٤")).not.toBeInTheDocument();
  });

  it("opens the current lesson without a next link into a locked lesson", async () => {
    renderAt("/lessons/3");

    expect(await screen.findByText("الدرس التجريبي ٣")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /الدرس التالي/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /الدرس السابق/ })).toBeInTheDocument();
  });

  it("links to the next lesson when that lesson is open", async () => {
    renderAt("/lessons/1");

    const next = await screen.findByRole("link", { name: /الدرس التالي/ });
    expect(next).toHaveAttribute("href", "/lessons/2");
  });
});

describe("login role", () => {
  it("opens in parent mode when the home page asks for it", async () => {
    renderAt("/login?role=parent");

    expect(await screen.findByText("البريد الإلكتروني")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ولي أمر" })).toHaveAttribute("aria-pressed", "true");
  });

  it("opens in child mode by default", async () => {
    renderAt("/login");

    expect(await screen.findByText("اسم المستخدم")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "طفل" })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("home page", () => {
  it("sends parents to the login form in parent mode", async () => {
    renderAt("/");

    expect(await screen.findByRole("link", { name: /دخول ولي الأمر/ })).toHaveAttribute(
      "href",
      "/login?role=parent",
    );
  });
});

describe("admin tabs", () => {
  it("moves between sections with the arrow keys", async () => {
    renderAt("/admin");

    const lessonsTab = await screen.findByRole("tab", { name: "الدروس" });
    expect(lessonsTab).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(lessonsTab, { key: "ArrowLeft" });
    expect(await screen.findByRole("tab", { name: "الأسئلة" })).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(screen.getByRole("tab", { name: "الأسئلة" }), { key: "Home" });
    expect(await screen.findByRole("tab", { name: "الدروس" })).toHaveAttribute("aria-selected", "true");
  });

  it("keeps only the selected tab in the tab order", async () => {
    renderAt("/admin");

    const lessonsTab = await screen.findByRole("tab", { name: "الدروس" });
    expect(lessonsTab).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("tab", { name: "المستخدمون" })).toHaveAttribute("tabindex", "-1");
  });
});
