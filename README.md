# BriefReady — Project Brief Review

> Quote-verified project brief review tool for freelancers and small teams.  
> Built by Team **The OverFitters** for **HackTheFuture Hackathon — Round 2 (The Build)**.

## Live Demo & Walkthrough
- **Live Production App (Vercel):** `[INSERT_LIVE_URL]`
- **60-Second Silent Walkthrough Video:** `[INSERT_VIDEO_URL]`
- **Source Repository:** https://github.com/adiityee/briefready

## Overview
Paste one raw client message (for example, `"Build a modern website quickly"`) and BriefReady turns it into a structured, quote-verified review without inventing scope. Every **Confirmed** or **Unclear** item is anchored to an exact verbatim substring in the original message, while every **Missing** gap from our fixed 6-item checklist is clearly flagged as `"To be confirmed"`. Edit the draft brief inline, check off deliverables, and copy polite, prioritised clarifying questions ready for WhatsApp or email.

## Architecture & Proof Lock (3-Step Verifier)
BriefReady runs **100% client-side** in the browser with zero backend, zero accounts, and zero bundled API keys.

1. **Step A — Propose:** The normalizer (`src/engine/normalize.ts`) strips forwarded email headers/quoted threads, then deterministic extractors + 7 edge-case regex rules + vague-word detectors propose candidate `{ field, status, value, quote, start, end }` items.
2. **Step B — Exact Quote & Support Check (`src/engine/proofLock.ts`):** Verifies `originalText.slice(start, end) === quote` character-for-character and checks that key numbers/keywords in `value` are supported by `quote`. Any unsupported claim is pushed to `rejectedQuotes[]` and downgraded to `missing` (`"To be confirmed"`).
3. **Step C — Clarity & Negation Check:** Downgrades any `confirmed` quote containing vague terms, tentative language, or negation triggers (such as `"no login required"`) to `unclear` with a clarifying question.

Fixed 6-item Missing checklist: `pages`, `features`, `content_owner`, `deadline`, `budget`, `definition_of_done`.

## Tech Stack (Exact Versions from `package.json`)
- **UI & Build:** React `^19.3.1`, TypeScript `~7.1.2`, Vite `^8.4.5`, Tailwind CSS `^3.4.19`, Lucide React `^1.96.0`
- **Testing & Lint:** Vitest `^5.1.2`, Testing Library (`@testing-library/react` `^16.3.3`, `@testing-library/jest-dom` `^8.0.0`), `jsdom` `^29.1.1`, `oxlint` `^1.98.0`
- **Storage & Hosting:** Browser `localStorage` (wrapped in `try/catch` with in-memory fallback + `Session only` mode) and static Vercel hosting.
- **Optional BYO-Key LLM Layer:** **Cut First for Round 2** so the deterministic core works offline with zero API risk.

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

## Evaluation Summary & Round 1 → Round 2 Status
- **Evaluation Corpus (`eval/dataset_30_anonymized.json`):** 30 anonymized synthetic requests (`15` English + `15` Hinglish; `10` tuning / `20` held-out).
- **Held-Out Engine Results (`eval/score_summary.csv`, commit `d7fda5c`):**
  - **Exact-Quote Rate:** `100.0%` (`102 / 102` spans verified verbatim)
  - **English held-out (10 req / 60 decisions):** `confirmed` F1 `90.9%` (P `95.2%`, R `87.0%`), `unclear` F1 `80.0%` (P `100.0%`, R `66.7%`), `missing` F1 `89.3%` (P `80.6%`, R `100.0%`)
  - **Hinglish held-out (10 req / 60 decisions):** `confirmed` F1 `82.4%` (P `93.3%`, R `73.7%`), `unclear` F1 `58.8%` (P `100.0%`, R `41.7%`), `missing` F1 `84.1%` (P `72.5%`, R `100.0%`)
  - **Field-level False-Confirmed Rate:** `5.6%` (`2 / 36` — both due to messages mixing one Confirmed feature with one Unclear/negated feature in the same field; zero hallucinated quotes).
- **Completed Features vs. Round 1 Changes:** See [`docs/CHANGES_FROM_R1.md`](docs/CHANGES_FROM_R1.md).
- **QA & Usability Testing:** See [`docs/TESTING_REPORT.md`](docs/TESTING_REPORT.md) (5+ real human user tests & browser smoke checks tracked honestly).

## Team Contributions (Round 2)
- **Aditi Patil** (`@adiityee`) — Team Leader & Frontend Lead: responsive split-screen React/TypeScript UI, clickable quote-span highlighting, inline editable brief and deliverables checklist, copy UX, accessibility, CI, and Vercel deployment.
- **Sai Patil** (`@Saipatil001`) — Core Logic & Proof Lock Lead: shared TypeScript contract, forwarded-header normalizer, 7 edge-case regex rules with negation guard, fixed 6-item Missing checklist, 3-step Proof Lock verifier, and Vitest test suite.
- **Samruddhi Jagdale** (`@Samruddhi-2746`) — Product, Data & Research Lead: synthetic sample fixtures (`src/data/samples.ts`), prioritised client question templates (`src/data/questionTemplates.ts`), 30-request English/Hinglish evaluation corpus (`eval/`), QA & testing report (`docs/TESTING_REPORT.md`), Round 1→2 change log, Round 3 specs, PDF content outline, and README disclosures.

## Disclosures (Submission Integrity)
- **Build Window:** All production product code developed during the official 4-day Round 2 build window.
- **Libraries & Starter Template:** React, Vite (`react-ts` template), TypeScript, Tailwind CSS, Lucide React, Vitest, Testing Library, jsdom, and oxlint (MIT / open-source licenses).
- **Fonts:** System sans-serif / monospace fallback stack (no external tracking font required).
- **Sample & Evaluation Data:** All built-in app samples and 30 evaluation corpus entries are synthetic and anonymized with zero real client PII, emails, phone numbers, or URLs.
- **AI Coding Assistance:** Google Antigravity and Gemini/Claude were used for planning, scaffolding, documentation drafting, and code/regex review assistance. All generated files, metrics, and tests were executed, reviewed, and verified by the team.

## Three Major Round 3 Improvements
Full technical specs in [`docs/ROUND3_IMPROVEMENTS.md`](docs/ROUND3_IMPROVEMENTS.md):
1. **Paste Client Reply (Reply Loop)** — Multi-turn reconciliation engine mapping follow-up client replies back to prior Missing/Unclear items with Turn-attributed quotes and undoable version history.
2. **Contradiction Alerts** — Cross-clause conflict detector flagging contradictory urgency, calendar dates, and feature negations with linked quotes and a tie-breaker question.
3. **Scope Change Check** — Agreed-brief baseline snapshot diffing new follow-up requests against locked scope to generate a ready-to-send change-request summary.
