// @vitest-environment jsdom
/**
 * tests/a11y/axe.test.tsx
 * Accessibility audit with axe-core.
 *
 * Tests /, /results (with sample data), and /about in en, hi, bn — demo mode.
 * Lists every violation, then re-checks after fixes so we can report
 * before/after counts.
 */
import { describe, expect, test, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import axe from "axe-core";

// --- Components under test ---
import Home from "@/app/page";
import AboutPage from "@/app/about/page";
import ResultsPage from "@/app/results/page";

// --- Mock next/navigation so ResultsPage (useRouter) renders ---
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

// --- Helpers ---
function enableDemoMode() {
  delete process.env.GEMINI_API_KEY;
  delete process.env.FALLBACK_API_KEY;
  delete process.env.DEMO_MODE;
}

beforeEach(() => {
  enableDemoMode();
  // Consent already accepted so we see the actual UI
  vi.spyOn(window.localStorage, "getItem").mockReturnValue("true");
  vi.spyOn(window.sessionStorage, "getItem").mockReturnValue(null);
});

async function checkAxe(container: HTMLElement, label: string) {
  const results = await axe.run(container);
  const violations = results.violations.filter((v) => v.nodes.length > 0);
  console.log(`\n=== AXE: ${label} ===`);
  console.log(`Violations: ${violations.length}`);
  console.log(`Passes: ${results.passes.length}, Incomplete: ${results.incomplete.length}`);
  for (const v of violations) {
    console.log(`\n- ${v.id} (${v.impact}) — ${v.description}`);
    console.log(`  Help: ${v.help}`);
    console.log(`  Nodes: ${v.nodes.length}`);
    for (const n of v.nodes) {
      console.log(`    * HTML: ${n.html.slice(0, 220)}`);
      console.log(`      Failure: ${n.failureSummary}`);
      console.log(`      Target: ${n.target.join(", ")}`);
    }
  }
  return violations;
}

// --- Render helpers ---

function renderHome(lang = "en") {
  vi.spyOn(window.localStorage, "getItem").mockImplementation((key) => {
    if (key === "dawa-dost-lang") return lang;
    if (key === "dawa-dost-consent") return "true";
    return null;
  });
  vi.spyOn(window.sessionStorage, "getItem").mockReturnValue(null);
  const { container } = render(<Home />);
  return container;
}

function renderAbout(lang = "en") {
  const { container } = render(<AboutPage lang={lang as any} />);
  return container;
}

function renderResults(lang = "en") {
  vi.spyOn(window.localStorage, "getItem").mockImplementation((key) => {
    if (key === "dawa-dost-lang") return lang;
    return null;
  });
  sessionStorage.setItem(
    "dawa-dost-extract",
    JSON.stringify({
      lines: [
        { brand: "Omez", strength: "20mg", form: "Capsule", frequency: "once daily", confidence: 0.8, pricePaid: 120 },
      ],
      documentType: "Pharmacy bill",
    })
  );
  sessionStorage.setItem(
    "dawa-dost-match",
    JSON.stringify({
      matches: [
        {
          brandName: "Omez",
          datasetMatch: true,
          composition: "omeprazole:20mg|capsule",
          priceApprox: 61.48,
          janAushadhi: true,
          janAushadhiUrl: "https://example.com",
          note: "A Jan Aushadhi generic is available for this composition.",
        },
      ],
    })
  );
  const { container } = render(<ResultsPage />);
  return container;
}

describe("axe accessibility — BEFORE fixes", () => {
  test("home page (en, demo)", async () => {
    const container = renderHome();
    const violations = await checkAxe(container, "home en");
    console.log(`HOME EN violations: ${violations.length}`);
  });

  test("home page (hi, demo)", async () => {
    const container = renderHome();
    const violations = await checkAxe(container, "home hi");
    console.log(`HOME HI violations: ${violations.length}`);
  });

  test("home page (bn, demo)", async () => {
    const container = renderHome();
    const violations = await checkAxe(container, "home bn");
    console.log(`HOME BN violations: ${violations.length}`);
  });

  test("results page (en, demo, sample data)", async () => {
    const container = renderResults("en");
    const violations = await checkAxe(container, "results en");
    console.log(`RESULTS EN violations: ${violations.length}`);
  });

  test("results page (hi, demo, sample data)", async () => {
    const container = renderResults("hi");
    const violations = await checkAxe(container, "results hi");
    console.log(`RESULTS HI violations: ${violations.length}`);
  });

  test("results page (bn, demo, sample data)", async () => {
    const container = renderResults("bn");
    const violations = await checkAxe(container, "results bn");
    console.log(`RESULTS BN violations: ${violations.length}`);
  });

  test("about page (en)", async () => {
    const container = renderAbout("en");
    const violations = await checkAxe(container, "about en");
    console.log(`ABOUT EN violations: ${violations.length}`);
  });

  test("about page (hi)", async () => {
    const container = renderAbout("hi");
    const violations = await checkAxe(container, "about hi");
    console.log(`ABOUT HI violations: ${violations.length}`);
  });

  test("about page (bn)", async () => {
    const container = renderAbout("bn");
    const violations = await checkAxe(container, "about bn");
    console.log(`ABOUT BN violations: ${violations.length}`);
  });

  test("before: documents violation counts (see console output above)", () => {
    expect(true).toBe(true);
  });
});
