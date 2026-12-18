import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { VoiceRecorderPanel } from "@/components/noor/VoiceRecorderPanel";
import { render } from "@testing-library/react";
import { renderAt } from "./render-at";

describe("Phase 2 learning flow: writing canvas and voice recorder", () => {
  it("renders all 6 sequential tabs in /letters and switches to the interactive writing canvas", async () => {
    renderAt("/letters?letter=ba");

    expect(await screen.findByRole("tab", { name: "٤. الكتابة التفاعلية" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "٥. القراءة والتسجيل" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "٦. الاختبار واللعب" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "٤. الكتابة التفاعلية" }));

    expect(await screen.findByLabelText("لوحة كتابة حرف الباء (منفصل)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "١. تتبّع الحرف" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText(/لا تُمنح درجات آلية زائفة للخط/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "٢. اكتب بنفسك" }));
    expect(screen.getByRole("button", { name: "تلميح خفيف" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /كلمة \(/ }));
    expect(screen.getByLabelText(/لوحة كتابة حرف الباء \(كلمة/)).toBeInTheDocument();
  });

  it("switches to reading tab in /letters and displays local voice recording privacy note", async () => {
    renderAt("/letters?letter=mim");

    fireEvent.click(await screen.findByRole("tab", { name: "٥. القراءة والتسجيل" }));

    expect(
      await screen.findByRole("heading", { name: "سجّل صوتك وقارنه بالنموذج" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/التسجيل محفوظ مؤقتًا على جهازك فقط لإعادة السماع، ولا يُرفع إلى أي خادم/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "النطق النموذجي" })).toBeInTheDocument();
  });

  it("handles unsupported MediaRecorder gracefully in VoiceRecorderPanel", () => {
    render(<VoiceRecorderPanel modelText="بَيْت" modelLabel="كلمة" />);

    fireEvent.click(screen.getByRole("button", { name: "ابدأ التسجيل" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "المتصفح الحالي لا يدعم تسجيل الصوت بالميكروفون.",
    );
  });

  it("navigates step-by-step with Next/Previous controls inside /letters", async () => {
    renderAt("/letters?letter=ba");

    const nextBtn = await screen.findByRole("button", {
      name: /التالي: ٢\. الحركات والتنوين/,
    });
    fireEvent.click(nextBtn);
    expect(
      await screen.findByRole("heading", { name: "الحركات القصيرة والسكون والشدة" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /السابق: ١\. الأشكال والتدريب/ }));
    expect(
      await screen.findByRole("heading", { name: "أشكال حرف الباء في الكلمات" }),
    ).toBeInTheDocument();
  });
});

describe("Phase 2 academic honesty on /assistant", () => {
  it("displays rule-based disclaimer and comparison card without claiming generative AI", async () => {
    renderAt("/assistant");

    expect(
      await screen.findByText("شفافية أكاديمية: مساعد قواعد محلي (ليس ذكاءً اصطناعيًا توليديًا)"),
    ).toBeInTheDocument();
    expect(screen.getByText("الحالي: مساعد قواعد محلي (مجاني)")).toBeInTheDocument();
    expect(screen.getByText("خيار مستقبلي: نموذج ذكاء اصطناعي (LLM)")).toBeInTheDocument();
  });
});
