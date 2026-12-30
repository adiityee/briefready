# BriefReady — Project Brief Review

> Quote-verified project brief review tool for freelancers and small teams.  
> Built by Team **The OverFitters** for **HackTheFuture Hackathon — Round 2 (The Build)**.

## Live Demo & Walkthrough
- **Live Production App (Vercel):** https://briefready-app-lyart.vercel.app
- **60-Second Silent Walkthrough Video:** `[PENDING — INSERT_VIDEO_URL]`
- **Source Repository:** https://github.com/adiityee/briefready

## Overview
Paste one raw client message (for example, `"Build a modern website quickly"`) and BriefReady turns it into a structured, quote-verified review without inventing scope. Every **Confirmed** or **Unclear** item is anchored to an exact verbatim substring in the original message, while every **Missing** gap from our fixed 6-item checklist is clearly flagged as `"To be confirmed"`. Edit the draft brief inline (with `"Your edit"` provenance guard), test the real verifier inside the **Try to fool Proof Lock** drawer, download Markdown (`briefready-draft.md`) or print/save a clean PDF, and copy prioritised clarifying questions ready for WhatsApp or email.

## Architecture & Proof Lock (3-Step Verifier)
BriefReady runs **100% client-side** in the browser with zero backend, zero accounts, zero external font CDN requests (`index.html` and `src/index.css` use system font stacks only), zero bundled API keys, and zero network calls from the live UI (`src/App.tsx` and `src/components/*`).

- **Strict CSP (`connect-src 'none'`):** `vercel.json` is committed on `develop` and `main` (merged in PR #32, `19103b9`) with `Content-Security-Policy: default-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`, enforcing zero outbound API or font requests at runtime — **verified live on 2026-12-30** on https://briefready-app-lyart.vercel.app via DevTools Console blocking external `fetch()` calls (`example.com` and `claude.ai`) with `0` app errors.
- **Privacy & Storage:** `localStorage` access is wrapped in `try/catch` with an in-memory fallback (`src/utils/storage.ts`), alongside a **Session only** switch and **Clear Data** reset button. Pasted client text is rendered strictly as plain JSX text (never `dangerouslySetInnerHTML` or `innerHTML`).

1. **Step A — Propose:** The normalizer (`src/engine/normalize.ts`) strips forwarded email headers/quoted threads, then deterministic extractors + 7 edge-case regex rules + vague-word detectors + unsettled budget/deadline checks (`src/engine/uncertainty.ts`) + evidence checks and Hinglish patterns (`PR #28`) propose candidate `{ field, status, value, quote, start, end }` items.
2. **Step B — Exact Quote & Support Check (`src/engine/proofLock.ts`):** Verifies `originalText.slice(start, end) === quote` character-for-character and checks that key numbers/keywords in `value` are supported by `quote`. Any unsupported claim is pushed to `rejectedQuotes[]` and downgraded to `missing` (`"To be confirmed"`).
3. **Step C — Clarity & Negation Check:** Downgrades any `confirmed` quote containing vague terms, tentative language, or negation triggers (such as `"no login required"`) to `unclear` with a clarifying question.

- **All-Span / Overlapping Highlights (`src/utils/spans.ts`):** Splits text at every span boundary so overlapping quotes never nest or duplicate.
- **Manual-Override Guard (`src/utils/override.ts`):** Keeps a client quote after an edit only if the quote still supports the new value; otherwise drops quote/offsets and labels the item **`Your edit`**.
- **20,000-Character Limit Notice (`MAX_INPUT_CHARS = 20000`):** Warns cleanly in `OriginalRequestPanel` and reviews only the first `20,000` characters when a pasted message exceeds the cap.
- **Proof Lock Stress Test (`src/components/StressTestDrawer.tsx`):** Runs the real `verifyWithProofLock()` live on 5 simulated claims (4 false claims rejected/downgraded + 1 honest control Confirmed) without modifying user brief or storage.
- **Client-Side Export (`src/utils/exportBrief.ts`, `src/components/PrintBriefView.tsx`):** **Download .md** (`briefready-draft.md`, escaping `<` and `>`) and clean **Print / Save PDF** view (`@media print`).
- **Fixed 6-item Missing Checklist:** `pages`, `features`, `content_owner`, `deadline`, `budget`, `definition_of_done`.

## Tech Stack (Exact Versions from `package.json`)
- **Runtime Dependencies:** `react` `^19.3.1`, `react-dom` `^19.3.1`, `lucide-react` `^1.96.0`
- **Build & Tooling (`devDependencies`):** `vite` `^8.4.5`, `@vitejs/plugin-react` `^6.3.1`, `@vitejs/devtools` `^0.9.2`, `@vitejs/devtools-rolldown` `^0.9.2`, `@vitejs/devtools-vite` `^0.9.2`, `typescript` `~7.1.2`, `tailwindcss` `^3.4.19`, `postcss` `^8.5.35`, `autoprefixer` `^10.7.1`, `@types/node` `^26.6.12`, `@types/react` `^19.3.4`, `@types/react-dom` `^19.3.0`
- **Testing & Lint (`devDependencies`):** `vitest` `^5.1.2`, `@testing-library/react` `^16.3.3`, `@testing-library/jest-dom` `^8.0.0`, `jsdom` `^29.1.1`, `oxlint` `^1.98.0`
- **Storage & Hosting:** Browser `localStorage` (wrapped in `try/catch` with in-memory fallback + `Session only` mode) and static Vercel hosting.
- **Optional BYO-Key LLM Layer:** **Cut / disabled in live UI** to preserve strict `connect-src 'none'` CSP and deterministic offline reliability. *(Honest repo note: `src/engine/llmAdapter.ts` and `src/engine/piiMasker.ts` plus unit tests were merged on `develop` in PR #29 (`94b9b0e`), but they are not imported or exposed anywhere in `src/App.tsx` or `src/components/*`.)*

## Local Setup & Verification
```bash
git clone https://github.com/adiityee/briefready.git
cd briefready
npm ci
npm run dev            # http://localhost:5173
npm run typecheck      # tsc -p tsconfig.app.json --noEmit
npm run lint           # oxlint
npm run test -- --run  # Vitest suite (7 files, 117 tests)
npm run build          # tsc -b && vite build
```

To re-run the reproducible evaluation suite and refresh `eval/score_summary_latest.csv` and `eval/score_summary_blind10.csv` (keeping `eval/score_summary.csv` untouched):
```powershell
$env:WRITE_EVAL="1"; npx vitest --run eval/run_eval; Remove-Item Env:WRITE_EVAL
```

## Evaluation Summary & Round 1 → Round 2 Status
- **Evaluation Corpora:**
  - `eval/dataset_30_anonymized.json`: 30 anonymized synthetic requests (`15` English + `15` Hinglish; `10` tuning / `20` held-out).
  - `eval/blind_10.json`: 10 newer blind anonymized synthetic requests (`5` English + `5` Hinglish; `60` decisions).
- **v2.0 Held-Out (frozen blind baseline, 20 req / 120 decisions — `eval/score_summary.csv`):**
  - **Exact-Quote Rate:** `100.0%` (`102 / 102` spans verified verbatim)
  - **Combined:** `confirmed` F1 `87.2%` (P `94.4%`, R `81.0%`), `unclear` F1 `70.3%` (P `100.0%`, R `54.2%`), `missing` F1 `86.4%` (P `76.1%`, R `100.0%`), False-Confirmed `5.6%` (`2 / 36`)
- **v2.2 Held-Out (*seen set, not blind*, 20 req / 120 decisions — live engine / `eval/score_summary_latest.csv`):**
  - **Exact-Quote Rate:** `100.0%` (`101 / 101` spans verified verbatim)
  - **English held-out:** `confirmed` F1 `90.9%` (P `95.2%`, R `87.0%`), `unclear` F1 `80.0%` (P `100.0%`, R `66.7%`), `missing` F1 `89.3%` (P `80.6%`, R `100.0%`), False-Confirmed `4.8%` (`1 / 21`)
  - **Hinglish held-out:** `confirmed` F1 `82.4%` (P `93.3%`, R `73.7%`), `unclear` F1 `66.7%` (P `100.0%`, R `50.0%`), `missing` F1 `85.3%` (P `74.4%`, R `100.0%`), False-Confirmed `6.7%` (`1 / 15`)
  - **Combined held-out:** `confirmed` F1 `87.2%` (P `94.4%`, R `81.0%`), `unclear` F1 `73.7%` (P `100.0%`, R `58.3%`), `missing` F1 `87.1%` (P `77.1%`, R `100.0%`), False-Confirmed `5.6%` (`2 / 36` — both due to mixed Confirmed + Unclear/negated features in the same field; zero hallucinated quotes).
- **v2.2 `eval/blind_10.json` (new blind set, 10 req / 60 decisions — live engine / `eval/score_summary_blind10.csv`):**
  - **Exact-Quote Rate:** `100.0%` (`45 / 45` spans verified verbatim)
  - **Combined:** `confirmed` F1 `73.7%` (P `73.7%`, R `73.7%`), `unclear` F1 `72.7%` (P `100.0%`, R `57.1%`), `missing` F1 `90.0%` (P `81.8%`, R `100.0%`), False-Confirmed `26.3%` (`5 / 19`).
  - See [`docs/TESTING_REPORT.md`](docs/TESTING_REPORT.md) for the full breakdown, `eval/` snapshot note, and failure taxonomy.
- **Completed Features vs. Round 1 Changes:** See [`docs/CHANGES_FROM_R1.md`](docs/CHANGES_FROM_R1.md).
- **QA & Usability Testing:** See [`docs/TESTING_REPORT.md`](docs/TESTING_REPORT.md) (Cohen's κ, 5 real human user tests `P1–P5`, and browser checks `QA-6`–`QA-8` remain marked **Pending** until executed).

## Team Contributions (Round 2)
- **Aditi Patil** (`@adiityee`) — Team Leader & Frontend/Release Lead: responsive split-screen React/TypeScript UI, all-span overlapping highlighting (`src/utils/spans.ts`), Proof Lock Stress Test drawer (`src/components/StressTestDrawer.tsx`), manual-override `"Your edit"` guard (`src/utils/override.ts`), 20,000-character limit notice, client-side Markdown download + clean Print/Save PDF (`src/utils/exportBrief.ts`, `src/components/PrintBriefView.tsx`), inline editable brief & deliverables checklist, copy UX, accessibility, CI, Vercel deployment, and stepping in to sync Round 2 v2.2 docs.
- **Sai Patil** (`@Saipatil001`) — Core Logic & Proof Lock Lead: shared TypeScript contract, forwarded-header normalizer, 7 edge-case regex rules with negation guard, fixed 6-item Missing checklist, 3-step Proof Lock verifier, unsettled budget/deadline checks (`src/engine/uncertainty.ts`), evidence checks & Hinglish patterns (`PR #28`), optional unwired BYO-key Gemini adapter & PII masker (`PR #29`), and Vitest test suite.
- **Samruddhi Jagdale** (`@Samruddhi-2746`) — Product, Data & Research Lead: synthetic sample fixtures (`src/data/samples.ts`), prioritised client question templates (`src/data/questionTemplates.ts`), 30-request English/Hinglish evaluation corpus, `eval/blind_10.json`, reproducible runner (`eval/run_eval.test.ts`), QA & testing report (`docs/TESTING_REPORT.md`), Round 1→2 change log, Round 3 specs, PDF content outline, and README disclosures.

## Disclosures (Submission Integrity)
- **Build Window:** All production product code developed during the official 4-day Round 2 build window.
- **Libraries & Starter Template:** React, Vite (`react-ts` template), TypeScript, Tailwind CSS, Lucide React, Vitest, Testing Library, jsdom, and oxlint (MIT / open-source licenses).
- **Fonts:** System sans-serif / monospace fallback stack (zero external font CDN requests).
- **Sample & Evaluation Data:** All built-in app samples and evaluation corpus entries are synthetic and anonymized with zero real client PII, emails, phone numbers, or URLs.
- **AI Coding Assistance:** **Google Antigravity**, **Gemini**, and **Claude** were used for planning, scaffolding, documentation drafting, and code/regex review assistance. Specifically, **the three v2.2 starter patches (`v22-aditi-p0.patch`, `v22-sai-guard.patch`, `v22-samruddhi-eval.patch`) were generated by Claude and reviewed and tested by the team**. All generated files, metrics, and tests were executed, reviewed, and verified by the team.

## Three Major Round 3 Improvements (Unbuilt — Reserved for Round 3)
Full technical specs & demo acceptance table in [`docs/ROUND3_IMPROVEMENTS.md`](docs/ROUND3_IMPROVEMENTS.md):
1. **Paste Client Reply** — Multi-turn reconciliation mapping follow-up client replies back to prior Missing/Unclear items with turn number, verbatim quote, and undo.
2. **Contradiction Alerts** — Cross-clause conflict detector quoting both conflicting statements plus one clarifying question (no silent winner).
3. **Scope Change Check** — Agreed-brief baseline diff flagging new follow-up scope requests with a polite reply; baseline never changes without a click.
