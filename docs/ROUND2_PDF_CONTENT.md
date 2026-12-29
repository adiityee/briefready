# Updated Round 2 Project PDF — Slide/Page Content Outline (v2.2)

> Replace every Round 1 *"planned / not built yet"* phrasing with real merged evidence and real screenshots captured from the live Production Vercel URL.

## Page 1 — Title & Live Links
- **Title:** BriefReady — Project Brief Review (Round 2: The Build, v2.2)
- **Team:** The OverFitters — Aditi Patil (`@adiityee`), Sai Patil (`@Saipatil001`), Samruddhi Jagdale (`@Samruddhi-2746`)
- **Live Production URL:** `[INSERT_LIVE_URL]`
- **GitHub Repo:** `https://github.com/adiityee/briefready`
- **60-Second Silent Video:** `[INSERT_VIDEO_URL]`

## Page 2 — Problem & Core Principle (Proof Lock)
- One-line problem: freelancers lose time and eat scope creep from vague messages like `"Build a modern website quickly"`.
- Show the **real working 3-step Proof Lock diagram** (`src/engine/proofLock.ts` + `src/engine/uncertainty.ts`):
  - Step A: Propose (`normalize.ts` + `extractors.ts` + `rules.ts` + `vagueWords.ts` + `uncertainty.ts`)
  - Step B: Exact Substring & Support Check (`originalText.slice(start, end) === quote`)
  - Step C: Clarity & Negation Check (`unclear` downgrade + clarifying question attached)

## Page 3 — Live App Walkthrough (Real Screenshots!)
Insert **4 real screenshots** captured from the live Production Vercel URL (1080p clean Incognito window):
1. Sample chip → `"Build a modern website quickly"` → `Review Request` (`1` Confirmed, `2` Unclear, `5` Missing).
2. Clicking Confirmed `website` / Unclear `modern` card → exact verbatim highlight in locked `OriginalRequestPanel` (powered by `src/utils/spans.ts`).
3. **"Try to fool Proof Lock"** Stress Test drawer (`src/components/StressTestDrawer.tsx`) showing 4 false claims rejected/downgraded + 1 honest control Confirmed.
4. `QuestionsPanel` → `Copy Client Questions` toast + pasted plain-text result in Notepad.

## Page 4 — Technical Architecture & Reliability
- Exact tech stack from `package.json`: React `19.3.1`, Vite `8.4.5`, TypeScript `~7.1.2`, Tailwind CSS `3.4.19`, Lucide React `1.96.0`, Vitest `5.1.2`, `oxlint` `1.98.0`.
- Zero backend, zero accounts, zero external font CDNs, zero bundled API keys, `try/catch` `localStorage` + `Session only` toggle.
- XSS plain-text JSX slicing (never `dangerouslySetInnerHTML`), WCAG 2.2 SC 1.4.1 icon + text + color badges, keyboard `:focus-visible`, manual edit integrity (`src/utils/override.ts`).
- 7 regex edge-case rules + negation guard + unsettled budget/deadline checks (`src/engine/uncertainty.ts`) + forwarded email header stripper + Vitest unit suite + GitHub Actions CI.

## Page 5 — Evaluation Results & QA Smoke Matrix (Honest Data)
- Drop in the 3-column table from `docs/TESTING_REPORT.md`:
  - **v2.0 Held-Out (20 req):** Exact-Quote `100.0%` (`102/102`), False-Confirmed `5.6%` (`2/36`), `confirmed` F1 `87.2%`
  - **v2.2 Held-Out (seen set, 20 req):** Exact-Quote `100.0%` (`102/102`), False-Confirmed `5.6%` (`2/36`)
  - **v2.2 Blind-10 (10 req):** Exact-Quote `100.0%` (`43/43`), False-Confirmed `26.3%` (`5/19`)
- Include the v2.2 failure taxonomy table (`19` wrong fields of `120`).
- Update `QA-6..QA-8`, Cohen's κ, and the 5-participant usability table (`P1–P5`) once completed — never leave `[PENDING]` in the final PDF!

## Page 6 — Completed Features vs. Round 1 Changes
- Copy table from `docs/CHANGES_FROM_R1.md` (Done / Cut / Pending).
- Explicitly highlight why the optional BYO-key LLM layer was **Cut** (offline reliability, zero API leakage, 100% quote-grounded core).

## Page 7 — Three Major Round 3 Improvements (Documents Only)
- Copy the **Quick Demo Acceptance Table** and specs from `docs/ROUND3_IMPROVEMENTS.md`:
  1. **Paste Client Reply** — Every change has a turn number, quote, and undo
  2. **Contradiction Alerts** — No silent winner; one alert quoting both + one question
  3. **Scope Change Check** — Baseline never changes without a click

## Page 8 — Individual Contributions & Integrity Disclosures
- Team roles + GitHub handles (`adiityee`, `Saipatil001`, `Samruddhi-2746`).
- Note spelling consistency: **Samruddhi Jagdale** across PDF, GitHub README, and all 3 individual forms.
- Disclosures: 4-day Round 2 build window, MIT libraries & Vite `react-ts` template, system font stack (no external font CDN), synthetic/anonymized data (zero PII), and AI coding assistance (**Google Antigravity**, **Gemini**, and **Claude** — including that the **three v2.2 starter patches were written by Claude and reviewed by the team**).
