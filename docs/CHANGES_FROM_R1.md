# Changes From Round 1 Proposal to Round 2 Build (v2.2)

> Team **The OverFitters** · BriefReady (HackTheFuture Round 2 — The Build)

| Round 1 Feature / Proposal Item | Planned Role | Round 2 Status | Notes & Honest Justification |
| :--- | :--- | :--- | :--- |
| Single pasted client request + locked verbatim source panel | Core MVP | **Done** | Implemented with exact `[start, end]` plain-text JSX slicing and overlapping span splitting (`src/utils/spans.ts`, `OriginalRequestPanel.tsx`). Zero `dangerouslySetInnerHTML`. |
| 3-state tags (`Confirmed` / `Unclear` / `Missing`) | Core MVP | **Done** | Paired Lucide icon + text label + color badges meeting WCAG 2.2 SC 1.4.1 (`ReviewCards.tsx`). |
| Manual tag override honesty (drop quote if edited value changes) | v2.2 P0 Fix | **Done** | Implemented in `src/utils/override.ts` so manual edits never pretend to carry a verbatim client quote. |
| 7 regex edge-case rules + negation guard | Core MVP | **Done** | Implemented in `src/engine/rules.ts` with fresh RegExp instances, case-sensitive `comparison_ref` lookbehind, and clause-level negation guard. |
| Unsettled budget & deadline uncertainty checks | v2.2 P0 Fix | **Done** | Implemented in `src/engine/uncertainty.ts` with 30 unit tests in `tests/uncertainty.test.ts` (catches questions, trailing hedges like *"Not sure yet."*, and past-price references). |
| Proof Lock Stress Test drawer | v2.2 P1 | **Done** | `src/components/StressTestDrawer.tsx` + `src/utils/stressCases.ts` runs real `verifyWithProofLock()` on 5 simulated claims (4 rejected/downgraded + 1 control Confirmed). |
| Forwarded email header & quote stripper | Core MVP | **Done** | Implemented in `src/engine/normalize.ts`; returns `strippedHeaderCount` and keeps original text safe as inert plain text. |
| Fixed 6-item Missing-detection checklist | Core MVP | **Done** | `pages`, `features`, `content_owner`, `deadline`, `budget`, `definition_of_done` enforced in `src/engine/checklist.ts`. |
| Editable brief, deliverables checklist & Copy Questions | Core MVP | **Done** | Implemented in `EditableBriefPanel.tsx` and `QuestionsPanel.tsx` with `"To be confirmed"` placeholders and plain-text copy. |
| `localStorage` + Session-only toggle + Clear Data | Core MVP | **Done** | Wrapped in `try/catch` with in-memory fallback (`src/utils/storage.ts`). Zero backend or accounts. |
| Built-in synthetic sample requests & question templates | Core MVP | **Done** | Synthetic samples in `src/data/samples.ts` (Hinglish sample + short chip titles on `feat/data-hinglish-sample`) and priority-ordered templates in `src/data/questionTemplates.ts`. |
| Reproducible Vitest evaluation runner (`eval/run_eval.test.ts`) | v2.2 P0 | **Done (branch `feat/eval-runner`)** | Added via `v22-samruddhi-eval.patch`; scores both `held_out` (20 req) and `blind_10` (10 req) separately and computes Cohen's κ via `eval/metrics.ts`. |
| Optional BYO-key LLM layer (4 h) | Cut First | **Cut** | Deliberately cut for Round 2 so the deterministic local-first MVP works offline with zero API failure risk, zero privacy leakage, and zero unverified claims. |
| Dual-labelling agreement (Cohen's κ) | Research | **Pending** | Formula implemented in `eval/metrics.ts`; two annotators must independently label all 30 items before reporting κ. |
| 5+ human usability tests (`P1–P5`) | Research | **Pending** | Must be run with 5 real participants on the live Vercel URL and recorded honestly in `docs/TESTING_REPORT.md`. |
| Live browser smoke checks (`QA-6`–`QA-8` + `QA-3` DOM check) | QA | **Pending** | Engine checks `QA-1`–`QA-5` passed; final Incognito browser checks on Vercel URL pending. |
| External `vercel.json` CSP header | v2.2 P1 | **Pending** | Not yet merged on `develop` (`2885dac`); verify before final release. |
