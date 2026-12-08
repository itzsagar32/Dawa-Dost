# Dawa Dost — Resume Context

## Project Overview & Stack
**Dawa Dost** — Indian medicine lookup tool. Upload a prescription/bill image → extract medicine lines via AI (Gemini Vision) → match against local `.br` dataset → show same-composition cheaper alternatives (Jan Aushadhi), price comparisons, schedule, explanations.

**Stack:** Next.js 16 (App Router, Turbopack), React 19, TypeScript strict, Tailwind, Vitest. Data is Brotli-compressed in `data/*.br` (medicines ~2 MB total). No uncompressed JSON committed.

**Root files:** `app/` (pages + API routes), `lib/` (matcher, llm, safety, buyLinks, dataset-utils, data-loader, mode, i18n, schemas, types, json-utils, providers/), `scripts/` (build-data), `data/` (.br + sample JSONs + raw CSV + README).

## Completed Work (recent turns)
- **`lib/mode.ts`** (created): `isDemoMode()` returns true when `DEMO_MODE=true` or no `GEMINI_API_KEY`/`FALLBACK_API_KEY`. `getPrivacyText(lang)` returns demo vs live text.
- **`app/api/extract/route.ts`** (rewritten): Demo mode returns `DEMO_PRESCRIPTION_RESULT`/`DEMO_BILL_RESULT` (sample extraction) without calling any AI provider. Live mode calls `callLLM`. Rate limiting preserved.
- **`app/page.tsx`** (rewritten): Demo mode triggers sample lines + persistent demo banner `"Demo mode: AI reading is switched off. These are sample results, not your medicines."` (not dismissible). `handleImage` routes to demo fallback when no API key. Real API path calls `/api/extract`. Sample bill handlers embedded.
- **`lib/llm.ts`** (~156 lines): Only AI provider code + safety guard. Dataset loading/matching logic moved out.
- **`lib/safety.ts`** (created): `checkSafetyGuard` + `checkSafety`.
- **`lib/dataset-utils.ts`** (created): `parseCompositionKey`, `normalizeText`, `expandMedicineRow`, `expandJanAushadhiRow`, `findJanAushadhi`, `localExplainOne`.
- **`lib/data-loader.ts`** (server-only): `loadData`, `loadParsedDataset` (Brotli decompress from `data/*.br`).
- **`lib/json-utils.ts`** (created): `extractJsonPayload`, `parseAndValidate`.
- **`lib/types.ts`** (created): Shared types (`MedicineRow`, `JanAushadhiRow`, `CompositionRecord`, `Dataset`, `ParsedDataset`, `CallLLMOptions`, etc.).
- **Deleted:** `AGENTS.md`, `build.log`, `DEMO.md`, `process-data.js`, `lib/index.ts`, `data/janaushadhi.json`.
- **Lint:** clean (0 errors, 0 warnings after removing unused eslint-disable directive). **tsc:** clean. **Tests:** 34/34 pass. **Build:** compiles successfully (`spawn EPERM` is Windows sandbox limit, not a code error).

## Current Errors / Blockers
1. **`lib/mode.ts` line 28-29:** `demoPrivacyText(lang)` / `livePrivacyText(lang)` — these are `Record<string, string>` objects being called as functions. TypeScript error: `Type 'Record<string, string>' has no call signatures`. Must change to `demoPrivacyText[lang] ?? demoPrivacyText["en"]`.
2. **`lib/i18n.ts`** missing demo-mode keys: `demoModeBanner`, `demoPrivacy`, `demoPrivacyLive`. Hook string already set to `"You paid Rs 480. The same medicine costs Rs 90."` (no change needed there).
3. **`lib/i18n.ts`** only English is functional; `hi`/`bn` dictionaries both alias `en`. Hindi/Bengali translations needed for demo banner + privacy text.
4. **`lib/data-loader.ts`** has `export async function loadData()` — async inside `'use server'` module triggers Next.js "Server Actions must be async functions" warning in Turbopack, but build still compiles.
5. **`.env.example`** missing `DEMO_MODE=` line. README missing demo-mode paragraph.
6. **Home page privacy text** (`getPrivacyText`) is defined in `lib/mode.ts` but not yet wired into the UI or about page — needs usage in consent/upload areas.

## Exact Next Steps (in order)
1. Fix `lib/mode.ts`: change `demoPrivacyText(lang)` → `demoPrivacyText[lang] ?? demoPrivacyText["en"]` (line 29), same for livePrivacyText.
2. Add i18n keys to `lib/i18n.ts`: `demoModeBanner`, `demoPrivacy`, `demoPrivacyLive` for en/hi/bn.
3. Wire `getPrivacyText(lang)` into home page upload area + about page (or add `demoPrivacy` key to i18n and use `t()` instead).
4. Add `DEMO_MODE=` to `.env.example`.
5. Update README.md: add demo-mode paragraph explaining default demo mode + `GEMINI_API_KEY` to enable live reading.
6. Run `npm run lint`, `npx tsc --noEmit`, `npm test`, `npx next build` — all must pass clean.
7. Commit/push and redeploy to Vercel.