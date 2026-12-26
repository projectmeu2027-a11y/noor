import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { nextAdminSection } from "@/lib/admin-tabs";
import { renderAt } from "./render-at";

describe("Unit 1 preview lessons", () => {
  it("does not expose removed Unit 2 lessons from their direct address", async () => {
    renderAt("/lessons/4");

    expect(await screen.findByText("لم نجد هذا الدرس")).toBeInTheDocument();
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

describe("admin access and tabs", () => {
  it("redirects a signed-out visitor away from admin data", async () => {
    renderAt("/admin");

    expect(await screen.findByRole("heading", { name: "تسجيل الدخول" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "الدروس" })).not.toBeInTheDocument();
  });

  it("moves between admin sections in RTL keyboard order", () => {
    expect(nextAdminSection("lessons", "ArrowLeft")).toBe("questions");
    expect(nextAdminSection("questions", "Home")).toBe("lessons");
    expect(nextAdminSection("lessons", "End")).toBe("users");
  });
});
