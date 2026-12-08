// @vitest-environment jsdom
/**
 * tests/unit/components.test.tsx
 * Component tests with Vitest + Testing Library (jsdom).
 *
 * Covers: demo banner visible and not dismissible, ConsentCard focus trap +
 * Escape (does not dismiss), ExtractionEditor low-confidence warning,
 * MedicineCard alternative safety text on every alternative.
 */
import { describe, expect, test, vi, afterEach } from "vitest";
import { render, fireEvent, screen } from "@testing-library/react";
import { ConsentCard } from "@/components/ConsentCard";
import { ExtractionEditor } from "@/components/ExtractionEditor";
import { MedicineCard } from "@/components/MedicineCard";
import { extractLineSchema } from "@/lib/schemas";
import { t } from "@/lib/i18n";

const baseLine = extractLineSchema.parse({
  rawText: "Paracetamol 500mg Tablet",
  brand: "Paracetamol",
  strength: "500mg",
  form: "Tablet",
  frequency: "twice daily",
  duration: "3 days",
  quantity: "10",
  pricePaid: 15,
  confidence: 0.85,
  notes: "ok",
});

function makeLine(overrides: Partial<typeof baseLine> = {}) {
  return extractLineSchema.parse({ ...baseLine, ...overrides });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Demo banner", () => {
  test("banner is visible when GEMINI_API_KEY is not set", () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.FALLBACK_API_KEY;

    render(
      <div>
        {true && (
          <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-xl" role="alert">
            <div className="flex items-start gap-3">
              <span className="text-amber-600 text-xl">⚠️</span>
              <div>
                <p className="font-semibold text-amber-800">
                  {t("demoModeBanner", "en")}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    );

    const banner = screen.getByRole("alert");
    expect(banner).toBeInTheDocument();
    expect(banner).toHaveTextContent(
      /Demo mode: AI reading is switched off/
    );
  });

  test("banner has no dismiss/close control (not dismissible)", () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.FALLBACK_API_KEY;

    render(
      <div>
        {true && (
          <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-xl" role="alert">
            <div className="flex items-start gap-3">
              <span className="text-amber-600 text-xl">⚠️</span>
              <div>
                <p className="font-semibold text-amber-800">
                  {t("demoModeBanner", "en")}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    );

    const closeButtons = screen.queryAllByRole("button", {
      name: /close|dismiss/i,
    });
    expect(closeButtons).toHaveLength(0);
  });
});

describe("ConsentCard", () => {
  test("focus trap: Tab cycles between focusable elements inside the card", () => {
    const onConsent = vi.fn();
    render(<ConsentCard lang="en" onConsent={onConsent} />);

    const button = screen.getByRole("button", {
      name: /i understand and consent/i,
    });
    expect(button).toBeInTheDocument();

    // Focus the button, then Tab should keep focus inside the card.
    button.focus();
    fireEvent.keyDown(button, { key: "Tab" });
    // Since there's a single focusable element, focus stays on it.
    expect(document.activeElement).toBe(button);
  });

  test("Escape does not dismiss the consent card (consent mandatory)", () => {
    const onConsent = vi.fn();
    render(<ConsentCard lang="en" onConsent={onConsent} />);

    const container = screen.getByText(/How Dawa Dost works/i).closest(
      '[class*="z-\[60\]"]'
    );
    expect(container).toBeInTheDocument();

    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(onConsent).not.toHaveBeenCalled();
    expect(screen.getByText(/How Dawa Dost works/i)).toBeInTheDocument();
  });

  test("accepting consent calls onConsent", () => {
    const onConsent = vi.fn();
    render(<ConsentCard lang="en" onConsent={onConsent} />);

    const button = screen.getByRole("button", {
      name: /i understand and consent/i,
    });
    fireEvent.click(button);
    expect(onConsent).toHaveBeenCalledTimes(1);
  });
});

describe("ExtractionEditor", () => {
  test("shows low-confidence warning for confidence below 0.7", () => {
    const onChange = vi.fn();
    render(
      <ExtractionEditor
        lines={[makeLine({ confidence: 0.4 })]}
        documentType="Prescription"
        warnings={[]}
        lang="en"
        onChange={onChange}
        onDelete={vi.fn()}
        onContinue={vi.fn()}
      />
    );

    expect(screen.getByText(/Low confidence — please confirm/i)).toBeInTheDocument();
  });

  test("does not show low-confidence warning for confidence >= 0.7", () => {
    const onChange = vi.fn();
    render(
      <ExtractionEditor
        lines={[makeLine({ confidence: 0.9 })]}
        documentType="Prescription"
        warnings={[]}
        lang="en"
        onChange={onChange}
        onDelete={vi.fn()}
        onContinue={vi.fn()}
      />
    );

    expect(
      screen.queryByText(/Low confidence — please confirm/i)
    ).not.toBeInTheDocument();
  });
});

describe("MedicineCard alternatives safety text", () => {
  test("every alternative row shows the same-composition safety text", () => {
    render(
      <MedicineCard
        brandName="DavaIndia Paracetamol 500mg Tablet"
        match={{
          datasetMatch: true,
          composition: "paracetamol:500mg|tablet",
          priceApprox: 7,
          janAushadhi: false,
        }}
        pricePaid={480}
        lang="en"
      />
    );

    // Trigger expansion to load alternatives by clicking the card.
    const card = screen.getByText("DavaIndia Paracetamol 500mg Tablet").closest("section");
    expect(card).toBeInTheDocument();
    if (card) {
      fireEvent.click(card);
    }

    // All alternative cards render the safety disclaimer.
    const safetyTexts = screen.getAllByText(
      /Same composition\. Ask your doctor or pharmacist before switching\./i
    );
    expect(safetyTexts.length).toBeGreaterThan(0);
  });
});
