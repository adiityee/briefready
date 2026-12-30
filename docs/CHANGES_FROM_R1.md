# Changes From Round 1 Proposal to Round 2 Build (v2.2)

> Team **The OverFitters** · BriefReady (HackTheFuture Round 2 — The Build)  
> Official Live Production URL: https://briefready-app-lyart.vercel.app · Repo state verified on `develop` (`cfebb73`).

## 1. Done / Cut / Pending Table (Matching Live App & `develop`)

| Round 1 Feature / Proposal Item | Planned Role | Round 2 Status | Notes & Honest Justification |
| :--- | :--- | :--- | :--- |
| Single pasted client request + locked verbatim source panel | Core MVP | **Done** | Implemented with exact `[start, end]` plain-text JSX slicing and all-span overlapping splitting (`src/utils/spans.ts`, `OriginalRequestPanel.tsx`). Zero `dangerouslySetInnerHTML`. |
| 3-state tags (`Confirmed` / `Unclear` / `Missing`) | Core MVP | **Done** | Paired Lucide icon + text label + color badges meeting WCAG 2.2 SC 1.4.1 (`ReviewCards.tsx`). |
| Manual tag override honesty (`"Your edit"` guard) | v2.2 P0 Fix | **Done** | `src/utils/override.ts` drops quote/offsets when an edit changes meaning; displays **`Your edit`** so manual edits never pretend to be client quotes. |
| `20,000`-character input limit notice | v2.2 P0 Fix | **Done** | `MAX_INPUT_CHARS = 20000` in `src/engine/analyzeRequest.ts` with clear warning notice in `OriginalRequestPanel.tsx` and toast in `App.tsx`. |
| 7 regex edge-case rules + negation guard | Core MVP | **Done** | Implemented in `src/engine/rules.ts` with fresh RegExp instances, case-sensitive `comparison_ref` lookbehind, and clause-level negation guard. |
| Unsettled budget & deadline uncertainty checks | v2.2 P0 Fix | **Done** | Implemented in `src/engine/uncertainty.ts` with 30 unit tests in `tests/uncertainty.test.ts` (catches questions, trailing hedges, and past-price references). |
| Evidence checks & Hinglish patterns (`PR #28`) | v2.2 Engine | **Done** | Merged on `develop` (`090e0f2`): tightened Proof Lock checks and Hinglish patterns; raised `unclear` F1 on both `held_out` (`70.3%` → `73.7%`) and `blind_10` (`60.0%` → `72.7%`). |
| Proof Lock Stress Test drawer | v2.2 P1 | **Done** | `src/components/StressTestDrawer.tsx` + `src/utils/stressCases.ts` runs real `verifyWithProofLock()` on 5 simulated claims (4 false claims rejected/downgraded + 1 control Confirmed). |
| Forwarded email header & quote stripper | Core MVP | **Done** | Implemented in `src/engine/normalize.ts`; returns `strippedHeaderCount` and keeps original text safe as inert plain text. |
| Fixed 6-item Missing-detection checklist | Core MVP | **Done** | `pages`, `features`, `content_owner`, `deadline`, `budget`, `definition_of_done` enforced in `src/engine/checklist.ts`. |
| Editable brief, deliverables checklist & Copy Questions | Core MVP | **Done** | Implemented in `EditableBriefPanel.tsx` and `QuestionsPanel.tsx` with `"To be confirmed"` placeholders and plain-text copy. |
| Client-side Markdown download + clean Print / Save PDF (`PR #27`) | v2.2 P1 | **Done** | Merged on `develop` (`a2bcf9e`): **Download .md** (`briefready-draft.md`, HTML angle brackets escaped) in `src/utils/exportBrief.ts` + clean `@media print` view in `src/components/PrintBriefView.tsx`. |
| `localStorage` + Session-only toggle + Clear Data | Core MVP | **Done** | Wrapped in `try/catch` with in-memory fallback (`src/utils/storage.ts`). Zero backend or accounts. |
| Built-in synthetic sample requests & question templates | Core MVP | **Done** | 5 synthetic samples in `src/data/samples.ts` (including Hinglish bakery + short chip titles) and priority-ordered templates in `src/data/questionTemplates.ts`. |
| Reproducible Vitest evaluation runner (`eval/run_eval.test.ts`) | v2.2 P0 | **Done** | Merged on `develop` (`49c0bf5`): scores both `held_out` (20 req) and `eval/blind_10.json` (10 req) separately; 7 test files / 117 tests pass. |
| Optional BYO-key LLM layer | Cut First | **Cut** | **Cut from the live app** to preserve strict `connect-src 'none'` CSP and focus on deterministic offline reliability. *(Honest repo note: an unwired `src/engine/llmAdapter.ts` + `src/engine/piiMasker.ts` + unit tests were merged on `develop` in PR #29 (`94b9b0e`), but they are **not imported or reachable** from `src/App.tsx` or any UI component.)* |
| Commit & verify `vercel.json` (`connect-src 'none'` CSP header) | v2.2 P1 | **Done** | Merged onto `develop` in PR #32 (`19103b9`, `fix/add-csp` `d1751b3`) and synced to `main` in PR #33 (`27bd37a`): `default-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`. **Verified live on 2026-12-30** on https://briefready-app-lyart.vercel.app via DevTools Console blocking external `fetch()` calls (`example.com` and `claude.ai`) with `0` app errors. |
| Fix `package.json` `typecheck` script | v2.2 P0 | **Done** | Updated from `"tsc --noEmit"` (which checked empty root `tsconfig.json`) to `"tsc -p tsconfig.app.json --noEmit"` so `npm run typecheck` checks `src/`. |
| Refresh committed `eval/score_summary_latest.csv` & `eval/score_summary_blind10.csv` | QA / Eval | **Done** | Both CSVs match live post-PR #28 engine output (`101/101` held-out committed in PR #31, `45/45` blind-10 committed in PR #35 / `cfebb73`, re-verified by `npx vitest --run eval/run_eval`). Frozen v2.0 baseline `eval/score_summary.csv` remains untouched. |
| Dual-labelling agreement (Cohen's κ) | Research | **Pending** | Formula implemented in `eval/metrics.ts`; two annotators must independently label all 30 items before reporting κ. |
| 5+ human usability tests (`P1–P5`) | Research | **Pending** | Must be run with 5 real participants on https://briefready-app-lyart.vercel.app/ and logged honestly in `docs/TESTING_REPORT.md`. |
| Live browser smoke checks (`QA-6`–`QA-8` + `QA-3` DOM check) | QA | **Pending** | Engine checks `QA-1`–`QA-5` passed; final Incognito browser checks on the live Vercel URL pending. |

---

## 2. Honest 3-Column Evaluation Comparison (Computed Numbers Only)

All numbers below come strictly from `eval/score_summary.csv` (frozen v2.0), `eval/score_summary_latest.csv` (post-PR #28, verified by `npx vitest --run eval/run_eval`), and `eval/score_summary_blind10.csv` (post-PR #28, verified by `npx vitest --run eval/run_eval`).

| Metric | v2.0 Held-Out — *blind baseline* (`eval/score_summary.csv`, 20 req / 120 dec.) | v2.2 Held-Out — *seen set, not blind* (`eval/score_summary_latest.csv`, 20 req / 120 dec.) | v2.2 `eval/blind_10.json` — *new blind set* (`eval/score_summary_blind10.csv`, 10 req / 60 dec.) |
| :--- | :---: | :---: | :---: |
| **Exact-Quote Rate (Combined)** | **100.0% (`102/102`)** | **100.0% (`101/101`)** | **100.0% (`45/45`)** |
| **Exact-Quote Rate (EN / Hinglish)** | `56/56` / `46/46` | `55/55` / `46/46` | `23/23` / `22/22` |
| **False-Confirmed Rate (Combined)** | `5.6%` (`2/36`) | `5.6%` (`2/36`) | `26.3%` (`5/19`) |
| **False-Confirmed Rate (EN / Hinglish)** | `4.8%` (`1/21`) / `6.7%` (`1/15`) | `4.8%` (`1/21`) / `6.7%` (`1/15`) | `33.3%` (`3/9`) / `20.0%` (`2/10`) |
| **`confirmed` P / R / F1 (Combined)** | `94.4%` / `81.0%` / `87.2%` | `94.4%` / `81.0%` / `87.2%` | `73.7%` / `73.7%` / `73.7%` |
| **`unclear` P / R / F1 (Combined)** | `100.0%` / `54.2%` / `70.3%` | `100.0%` / `58.3%` / `73.7%` | `100.0%` / `57.1%` / `72.7%` |
| **`missing` P / R / F1 (Combined)** | `76.1%` / `100.0%` / `86.4%` | `77.1%` / `100.0%` / `87.1%` | `81.8%` / `100.0%` / `90.0%` |

> **Why we label v2.2 held-out as *"seen set, not blind"*:** Because the v2.0 held-out failure taxonomy was already inspected before PR #28, held-out numbers are no longer a blind generalization estimate. Only `eval/blind_10.json` represents a newer unseen set (and its higher `26.3%` false-confirmed rate is reported plainly without hiding it).
>
> **Historical pre-PR #28 CSV note:** Prior to PR #31 (`eval/score_summary_latest.csv`) and `docs/round2-v22-final` (`eval/score_summary_blind10.csv`), those files held the pre-PR #28 snapshot (`102/102`, `unclear` F1 `70.3%`, `missing` F1 `86.4%` for held-out; `43/43`, `unclear` F1 `60.0%`, `missing` F1 `87.1%`, False-Confirmed `26.3%` / `5/19` for blind-10). `eval/score_summary.csv` remains permanently frozen at v2.0.
