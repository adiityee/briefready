# BriefReady — Project Brief Review

> Quote-verified project brief review tool for freelancers and small teams.  
> Built by Team **The OverFitters** for **HackTheFuture Hackathon — Round 2 (The Build)**.

## Live Demo & Walkthrough
- **Live Production App (Vercel):** `[INSERT_LIVE_URL]`
- **60-Second Silent Walkthrough Video:** `[INSERT_VIDEO_URL]`
- **Source Repository:** https://github.com/adiityee/briefready

## Overview
Paste one raw client message (for example, `"Build a modern website quickly"`) and BriefReady turns it into a structured, quote-verified review without inventing scope. Every **Confirmed** or **Unclear** item is anchored to an exact verbatim substring in the original message, while every **Missing** gap from our fixed 6-item checklist is clearly flagged as `"To be confirmed"`. Edit the draft brief inline, test the real verifier inside the **Proof Lock Stress Test** drawer, and copy polite, prioritised clarifying questions ready for WhatsApp or email.

## Architecture & Proof Lock (3-Step Verifier)
BriefReady runs **100% client-side** in the browser with zero backend, zero accounts, zero external font CDNs, and zero bundled API keys.

1. **Step A — Propose:** The normalizer (`src/engine/normalize.ts`) strips forwarded email headers/quoted threads, then deterministic extractors + 7 edge-case regex rules + vague-word detectors + unsettled budget/deadline checks (`src/engine/uncertainty.ts`) propose candidate `{ field, status, value, quote, start, end }` items.
2. **Step B — Exact Quote & Support Check (`src/engine/proofLock.ts`):** Verifies `originalText.slice(start, end) === quote` character-for-character and checks that key numbers/keywords in `value` are supported by `quote`. Any unsupported claim is pushed to `rejectedQuotes[]` and downgraded to `missing` (`"To be confirmed"`).
3. **Step C — Clarity & Negation Check:** Downgrades any `confirmed` quote containing vague terms, tentative language, or negation triggers (such as `"no login required"`) to `unclear` with a clarifying question.

- **Overlapping Highlights (`src/utils/spans.ts`):** Splits text at every span boundary so overlapping quotes never nest or duplicate.
- **Proof Lock Stress Test (`src/components/StressTestDrawer.tsx`):** Runs the real `verifyWithProofLock()` live on 5 simulated claims (4 false claims rejected/downgraded + 1 honest control Confirmed) without modifying user brief or storage.
- **Fixed 6-item Missing Checklist:** `pages`, `features`, `content_owner`, `deadline`, `budget`, `definition_of_done`.

## Tech Stack (Exact Versions from `package.json`)
- **UI & Build:** React `^19.3.1`, TypeScript `~7.1.2`, Vite `^8.4.5`, Tailwind CSS `^3.4.19`, Lucide React `^1.96.0`
- **Testing & Lint:** Vitest `^5.1.2`, Testing Library (`@testing-library/react` `^16.3.3`, `@testing-library/jest-dom` `^8.0.0`), `jsdom` `^29.1.1`, `oxlint` `^1.98.0`
- **Storage & Hosting:** Browser `localStorage` (wrapped in `try/catch` with in-memory fallback + `Session only` mode) and static Vercel hosting.
- **Optional BYO-Key LLM Layer:** **Cut / deferred** for Round 2 so the deterministic core works offline with zero API risk.

## Local Setup & Verification
```bash
git clone https://github.com/adiityee/briefready.git
cd briefready
npm ci
npm run dev            # http://localhost:5173
npm run typecheck      # tsc --noEmit
npm run lint           # oxlint
npm run test -- --run  # Vitest unit suite
npm run build          # tsc -b && vite build
```

To re-run the reproducible evaluation suite (added on branch `feat/eval-runner`):
```powershell
$env:WRITE_EVAL="1"; npx vitest --run eval/run_eval; Remove-Item Env:WRITE_EVAL
```

## Evaluation Summary & Round 1 → Round 2 Status
- **Evaluation Corpus (`eval/dataset_30_anonymized.json`):** 30 anonymized synthetic requests (`15` English + `15` Hinglish; `10` tuning / `20` held-out).
- **v2.0 / v2.2 Held-Out Engine Results (20 req / 120 decisions, seen set — `eval/score_summary.csv`):**
  - **Exact-Quote Rate:** `100.0%` (`102 / 102` spans verified verbatim)
  - **English held-out:** `confirmed` F1 `90.9%` (P `95.2%`, R `87.0%`), `unclear` F1 `80.0%` (P `100.0%`, R `66.7%`), `missing` F1 `89.3%` (P `80.6%`, R `100.0%`), False-Confirmed `4.8%` (`1 / 21`)
  - **Hinglish held-out:** `confirmed` F1 `82.4%` (P `93.3%`, R `73.7%`), `unclear` F1 `58.8%` (P `100.0%`, R `41.7%`), `missing` F1 `84.1%` (P `72.5%`, R `100.0%`), False-Confirmed `6.7%` (`1 / 15`)
  - **Combined held-out:** False-Confirmed `5.6%` (`2 / 36` — both due to mixed Confirmed + Unclear/negated features in the same field; zero hallucinated quotes).
- **v2.2 Blind-10 Baseline (10 req / 60 decisions, on branch `feat/eval-runner`):** Exact-Quote Rate `100.0%` (`43 / 43`), False-Confirmed `26.3%` (`5 / 19`). See [`docs/TESTING_REPORT.md`](docs/TESTING_REPORT.md) for the honest breakdown and failure taxonomy.
- **Completed Features vs. Round 1 Changes:** See [`docs/CHANGES_FROM_R1.md`](docs/CHANGES_FROM_R1.md).
- **QA & Usability Testing:** See [`docs/TESTING_REPORT.md`](docs/TESTING_REPORT.md) (Cohen's κ, 5 real human user tests, and browser checks `QA-6`–`QA-8` remain marked **Pending** until executed).

## Team Contributions (Round 2)
- **Aditi Patil** (`@adiityee`) — Team Leader & Frontend Lead: responsive split-screen React/TypeScript UI, overlapping span highlighting (`src/utils/spans.ts`), Proof Lock Stress Test drawer (`src/components/StressTestDrawer.tsx`), manual edit integrity (`src/utils/override.ts`), inline editable brief & deliverables checklist, copy UX, accessibility, CI, and Vercel deployment.
- **Sai Patil** (`@Saipatil001`) — Core Logic & Proof Lock Lead: shared TypeScript contract, forwarded-header normalizer, 7 edge-case regex rules with negation guard, fixed 6-item Missing checklist, 3-step Proof Lock verifier, unsettled budget/deadline checks (`src/engine/uncertainty.ts`), and Vitest test suite.
- **Samruddhi Jagdale** (`@Samruddhi-2746`) — Product, Data & Research Lead: synthetic sample fixtures (`src/data/samples.ts`), prioritised client question templates (`src/data/questionTemplates.ts`), 30-request English/Hinglish evaluation corpus & reproducible runner (`eval/`), QA & testing report (`docs/TESTING_REPORT.md`), Round 1→2 change log, Round 3 specs, PDF content outline, and README disclosures.

## Disclosures (Submission Integrity)
- **Build Window:** All production product code developed during the official 4-day Round 2 build window.
- **Libraries & Starter Template:** React, Vite (`react-ts` template), TypeScript, Tailwind CSS, Lucide React, Vitest, Testing Library, jsdom, and oxlint (MIT / open-source licenses).
- **Fonts:** System sans-serif / monospace fallback stack (zero external font CDN requests).
- **Sample & Evaluation Data:** All built-in app samples and evaluation corpus entries are synthetic and anonymized with zero real client PII, emails, phone numbers, or URLs.
- **AI Coding Assistance:** **Google Antigravity**, **Gemini**, and **Claude** were used for planning, scaffolding, documentation drafting, and code/regex review assistance. Specifically, **the three v2.2 starter patches (`v22-aditi-p0.patch`, `v22-sai-guard.patch`, `v22-samruddhi-eval.patch`) were written by Claude and reviewed by the team**. All generated files, metrics, and tests were executed, reviewed, and verified by the team.

## Three Major Round 3 Improvements
Full technical specs & demo acceptance table in [`docs/ROUND3_IMPROVEMENTS.md`](docs/ROUND3_IMPROVEMENTS.md):
1. **Paste Client Reply (Reply Loop)** — Multi-turn reconciliation engine mapping follow-up client replies back to prior Missing/Unclear items with Turn-attributed quotes and undoable version history.
2. **Contradiction Alerts** — Cross-clause conflict detector flagging contradictory urgency, calendar dates, and feature negations with linked quotes and a tie-breaker question.
3. **Scope Change Check** — Agreed-brief baseline snapshot diffing new follow-up requests against locked scope to generate a ready-to-send change-request summary.
