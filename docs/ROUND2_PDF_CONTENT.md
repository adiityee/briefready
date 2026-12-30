# Updated Round 2 Project PDF — Slide/Page Content Outline (`v2.2-round2`)

> Synced to `develop` (`cfebb73`) and live Vercel URL https://briefready-app-lyart.vercel.app. Capture fresh screenshots from the live Production URL in a clean Incognito window — never use mockups or fabricated numbers.

## Page 1 — Title & Live Links
- **Title:** BriefReady — Project Brief Review (`v2.2-round2`, Round 2: The Build)
- **Team:** The OverFitters — Aditi Patil (`@adiityee`), Sai Patil (`@Saipatil001`), Samruddhi Jagdale (`@Samruddhi-2746`)
- **Live Production URL:** https://briefready-app-lyart.vercel.app/
- **GitHub Repo:** https://github.com/adiityee/briefready
- **60-Second Silent Video:** `[PENDING — INSERT_VIDEO_URL]`

## Page 2 — Problem & Core Principle (Proof Lock)
- One-line problem: freelancers lose time and eat scope creep from vague messages like `"Build a modern website quickly"`.
- Show the **real working 3-step Proof Lock diagram** (`src/engine/proofLock.ts` + `src/engine/uncertainty.ts`):
  - **Step A — Propose:** `normalize.ts` + `extractors.ts` + `rules.ts` + `vagueWords.ts` + `uncertainty.ts` + PR #28 evidence checks & Hinglish patterns
  - **Step B — Exact Substring & Support Check:** `originalText.slice(start, end) === quote` (unsupported claims pushed to `rejectedQuotes[]` and downgraded to `missing`)
  - **Step C — Clarity & Negation Check:** Downgrades vague/tentative/negated phrases to `unclear` with a clarifying question attached

## Page 3 — Live App Walkthrough (Real Screenshots from `https://briefready-app-lyart.vercel.app/`)
Capture **5 real screenshots** from the live `v2.2-round2` build (1080p clean Incognito window):
1. Sample chip (`Vague 5 words`) → `"Build a modern website quickly"` → `Review Request` (`1` Confirmed, `2` Unclear, `5` Missing).
2. Clicking Review Cards → **all-span / overlapping highlights** inside locked `OriginalRequestPanel` (powered by `src/utils/spans.ts`).
3. **Manual-override `"Your edit"` guard** (`src/utils/override.ts`) showing quote stripped when edited value is no longer supported by the client message, plus the **`20,000`-char limit notice** (`MAX_INPUT_CHARS = 20000`).
4. **"Try to fool Proof Lock"** Stress Test drawer (`src/components/StressTestDrawer.tsx`) showing 4 false claims rejected/downgraded + 1 honest control Confirmed.
5. **Draft Brief** export buttons (**Download .md** → `briefready-draft.md` + clean **Print / Save PDF** view) and **QuestionsPanel** → `Copy Client Questions` toast + pasted plain-text result.

## Page 4 — Technical Architecture, Export & Security
- **Exact versions from `package.json`:** React `^19.3.1`, `react-dom` `^19.3.1`, `lucide-react` `^1.96.0`, Vite `^8.4.5`, `@vitejs/plugin-react` `^6.3.1`, TypeScript `~7.1.2`, Tailwind CSS `^3.4.19`, PostCSS `^8.5.35`, Autoprefixer `^10.7.1`, Vitest `^5.1.2`, Testing Library (`@testing-library/react` `^16.3.3`, `@testing-library/jest-dom` `^8.0.0`), `jsdom` `^29.1.1`, `oxlint` `^1.98.0` (`typecheck` runs `tsc -p tsconfig.app.json --noEmit`).
- **Client-side exports (`PR #27`):** `Download .md` (`src/utils/exportBrief.ts`, escaping `<` and `>`) and clean `@media print` layout (`src/components/PrintBriefView.tsx`).
- **Privacy & strict CSP (`connect-src 'none'` — live verified):** Zero backend, zero accounts, zero external font CDNs (system sans-serif/monospace stack), zero bundled API keys, zero network calls from the live UI, `try/catch` `localStorage` + `Session only` switch + `Clear Data`. `vercel.json` containing `default-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'` is merged on `develop` (PR #32, `19103b9`) and `main` (PR #33, `27bd37a`), and was **verified live on 2026-12-30** on https://briefready-app-lyart.vercel.app via DevTools Console blocking external `fetch()` calls (`example.com` and `claude.ai`) with `0` app errors.
- **Accessibility & safety:** Plain-text JSX slicing (never `dangerouslySetInnerHTML`), WCAG 2.2 SC 1.4.1 icon + text + color badges, keyboard `:focus-visible`, `"Your edit"` manual-override guard, `20,000`-character limit notice, 7 regex edge-case rules + negation guard + unsettled budget/deadline checks + forwarded email header stripper + **7 Vitest test files / 117 passing tests**.

## Page 5 — Evaluation Results & QA Smoke Matrix (Real Computed Data Only)
- Drop in the 3-column table from `docs/CHANGES_FROM_R1.md` / `docs/TESTING_REPORT.md`:
  - **v2.0 Held-Out (blind baseline, `eval/score_summary.csv`, 20 req / 120 dec.):** Exact-Quote `100.0%` (`102/102`), False-Confirmed `5.6%` (`2/36`), `confirmed` F1 `87.2%`, `unclear` F1 `70.3%`, `missing` F1 `86.4%`
  - **v2.2 Held-Out (*seen set, not blind*, `eval/score_summary_latest.csv`, 20 req / 120 dec.):** Exact-Quote `100.0%` (`101/101`), False-Confirmed `5.6%` (`2/36`), `confirmed` F1 `87.2%`, `unclear` F1 `73.7%`, `missing` F1 `87.1%`
  - **v2.2 `eval/blind_10.json` (new blind set, `eval/score_summary_blind10.csv`, 10 req / 60 dec.):** Exact-Quote `100.0%` (`45/45`), False-Confirmed `26.3%` (`5/19`), `confirmed` F1 `73.7%`, `unclear` F1 `72.7%`, `missing` F1 `90.0%`
- Include failure taxonomy (`18` wrong fields of `120` on live v2.2 held-out; `11` wrong fields of `60` on live `blind_10`).
- Fill `QA-6`–`QA-8`, `QA-3` browser check, Cohen's κ, and `P1–P5` human usability tests once actually completed — **never fabricate or leave fake numbers**.

## Page 6 — Completed Features vs. Round 1 Changes
- Copy the Done / Cut / Pending table from `docs/CHANGES_FROM_R1.md`.
- Explicitly explain why the optional BYO-key LLM layer is **Cut in the live app** (preserving strict `connect-src 'none'` CSP, zero API leakage, offline reliability; transparently noting PR #29's unwired `src/engine/llmAdapter.ts` + `src/engine/piiMasker.ts` exist on `develop` with unit tests only).

## Page 7 — Round 3 Improvement 1: Paste Client Reply *(UNBUILT)*
- **Status:** UNBUILT — reserved for Round 3 (spec in `docs/ROUND3_IMPROVEMENTS.md`).
- **Problem:** Freelancers rarely get all missing answers in one message; follow-up replies arrive later on WhatsApp or email without updating the brief safely.
- **Demo input:** `"4 pages, live by 15 March"` pasted after the first review.
- **Expected output:** Pages and Deadline move to Confirmed with quotes from turn 2.
- **Accepted when:** Every change has a turn number, quote, and undo.

## Page 8 — Round 3 Improvement 2: Contradiction Alerts *(UNBUILT)*
- **Status:** UNBUILT — reserved for Round 3 (spec in `docs/ROUND3_IMPROVEMENTS.md`).
- **Problem:** Real client messages contradict themselves within a single request or across turns, and today both conflicting statements can appear Confirmed silently.
- **Demo input:** `"We need a 5 page website. Actually make it 7 pages."` (today both show Confirmed).
- **Expected output:** One alert quoting both, plus one question.
- **Accepted when:** No silent winner.

## Page 9 — Round 3 Improvement 3: Scope Change Check *(UNBUILT)*
- **Status:** UNBUILT — reserved for Round 3 (spec in `docs/ROUND3_IMPROVEMENTS.md`).
- **Problem:** After a brief is agreed, casual follow-up requests introduce scope creep without clear visibility into what changed from the locked agreement.
- **Demo input:** Agreed brief, then `"can you also add payments?"`.
- **Expected output:** `"New scope: payments"` and a polite reply.
- **Accepted when:** Baseline never changes without a click.

## Page 10 — Individual Contributions & Integrity Disclosures
- Team roles + GitHub handles (`@adiityee`, `@Saipatil001`, `@Samruddhi-2746`).
- Name spelling consistency: **Samruddhi Jagdale** across PDF, GitHub README, and all 3 individual forms.
- Disclosures: 4-day Round 2 build window, MIT/open-source libraries & Vite `react-ts` template, system font stack (zero external font CDN requests), synthetic/anonymized data (zero PII), and AI coding assistance (**Google Antigravity**, **Gemini**, and **Claude** — specifically noting that the **three v2.2 starter patches were generated by Claude and reviewed and tested by the team**).
