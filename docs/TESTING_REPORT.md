# BriefReady — QA & Evaluation Testing Report (Round 2, v2.2)

> Product, Data & Research Lead: **Samruddhi Jagdale** (`@Samruddhi-2746`) *(synced on `docs/round2-v22` by Aditi Patil while Samruddhi is temporarily unavailable; zero logged QA items altered and zero metrics invented)*  
> Live Production URL: https://briefready-app-lyart.vercel.app/  
> Current `develop` baseline: `94b9b0e` (`7` Vitest files, **`117` passing tests** via `npm run test -- --run`, including `eval/run_eval.test.ts` (2), `tests/uncertainty.test.ts` (30), `tests/proofLock.test.ts` (28), `tests/rules.test.ts` (24), `tests/llmAdapter.test.ts` (15), `tests/normalize.test.ts` (10), and `tests/piiMasker.test.ts` (8)).

---

## 1. Three-Column Evaluation Summary (RQ1 & RQ2 — Real Engine Output)

Reproducible via `eval/run_eval.test.ts`:
```powershell
$env:WRITE_EVAL="1"; npx vitest --run eval/run_eval; Remove-Item Env:WRITE_EVAL
```

| Metric | v2.0 Held-Out — *blind baseline* (`eval/score_summary.csv`, 20 req) | v2.2 Held-Out — *seen set, not blind* (`eval/score_summary_latest.csv`*, 20 req) | v2.2 Blind-10 (`eval/blind_10.json` / `eval/score_summary_blind10.csv`*, 10 req) |
| :--- | :---: | :---: | :---: |
| **Total Decisions (req × 6 fields)** | 120 | 120 | 60 |
| **Exact-Quote Rate (Combined)** | **100.0% (`102/102`)** | **100.0% (`101/101`)** | **100.0% (`45/45`)** |
| **Exact-Quote Rate (EN / Hinglish)** | `56/56` / `46/46` | `55/55` / `46/46` | `23/23` / `22/22` |
| **False-Confirmed Rate (Combined)** | `5.6%` (`2/36`) | `5.6%` (`2/36`) | `26.3%` (`5/19`) |
| **False-Confirmed Rate (EN / Hinglish)** | `4.8%` (`1/21`) / `6.7%` (`1/15`) | `4.8%` (`1/21`) / `6.7%` (`1/15`) | `33.3%` (`3/9`) / `20.0%` (`2/10`) |
| **Combined `confirmed` F1 (P / R)** | `87.2%` (`94.4%` / `81.0%`) | `87.2%` (`94.4%` / `81.0%`) | `73.7%` (`73.7%` / `73.7%`) |
| **Combined `unclear` F1 (P / R)** | `70.3%` (`100.0%` / `54.2%`) | `73.7%` (`100.0%` / `58.3%`) | `72.7%` (`100.0%` / `57.1%`) |
| **Combined `missing` F1 (P / R)** | `86.4%` (`76.1%` / `100.0%`) | `87.1%` (`77.1%` / `100.0%`) | `90.0%` (`81.8%` / `100.0%`) |

*\*Live post-PR #28 (`090e0f2`) output verified directly by `npm run test -- --run` on `docs/round2-v22`; `eval/score_summary_latest.csv` and `eval/score_summary_blind10.csv` hold these updated rows as uncommitted working-tree changes, while `HEAD` still holds the pre-PR #28 snapshot (`102/102` held-out with `unclear` F1 `70.3%` / `missing` F1 `86.4%`, and `43/43` blind-10 with `unclear` F1 `60.0%` / `missing` F1 `87.1%`).*

### Per-Language Breakdown (Live Post-PR #28 Run)
- **`en_held_out` (10 req / 60 dec.):** `confirmed` P `95.2%` / R `87.0%` / F1 `90.9%` · `unclear` P `100.0%` / R `66.7%` / F1 `80.0%` · `missing` P `80.6%` / R `100.0%` / F1 `89.3%` · False-Confirmed `4.8%` (`1/21`) · Exact-Quote `55/55` (`100%`)
- **`hinglish_held_out` (10 req / 60 dec.):** `confirmed` P `93.3%` / R `73.7%` / F1 `82.4%` · `unclear` P `100.0%` / R `50.0%` / F1 `66.7%` · `missing` P `74.4%` / R `100.0%` / F1 `85.3%` · False-Confirmed `6.7%` (`1/15`) · Exact-Quote `46/46` (`100%`)
- **`en_blind_10` (5 req / 30 dec.):** `confirmed` P `66.7%` / R `75.0%` / F1 `70.6%` · `unclear` P `100.0%` / R `50.0%` / F1 `66.7%` · `missing` P `82.4%` / R `100.0%` / F1 `90.3%` · False-Confirmed `33.3%` (`3/9`) · Exact-Quote `23/23` (`100%`)
- **`hinglish_blind_10` (5 req / 30 dec.):** `confirmed` P `80.0%` / R `72.7%` / F1 `76.2%` · `unclear` P `100.0%` / R `66.7%` / F1 `80.0%` · `missing` P `81.3%` / R `100.0%` / F1 `89.7%` · False-Confirmed `20.0%` (`2/10`) · Exact-Quote `22/22` (`100%`)

> **Honesty notes:**
> 1. Scoring rule kept consistent: *any Confirmed span makes the field Confirmed* (switching this mid-way would artificially hide the 2 mixed-feature false-Confirmed cases without improving the product).
> 2. `eval/blind_10.json` was generated on `feat/eval-runner` prior to PR #28 Hinglish rule tuning; Samruddhi should replace or review those 10 messages before final submission so they reflect her own independent phrasing.
> 3. Detailed per-language (`en` / `hinglish` / `combined`) CSVs live in `eval/score_summary.csv` (frozen v2.0), `eval/score_summary_latest.csv`, and `eval/score_summary_blind10.csv`.

---

## 2. Failure Taxonomy

### A. v2.0 Held-Out (`eval/score_summary.csv`, 19 Wrong Fields of 120 — *Historical Frozen Baseline*)
| Type | Count | Examples |
| :--- | :---: | :--- |
| Content owner phrasing not recognised | 5 | `"Content aur photos hum share karenge"`, `"Copy images client dega"`, `"ready with our marketing lead"` |
| Page wording missed | 6 | Single-page and Hinglish page descriptions, `"and so on"` |
| Vague or relative deadline missed | 4 | `"jaldi"`, `"month-end"`, `"Christmas se pehle"` |
| Vague budget missed | 2 | `"nothing too expensive"`, `"Zyada expensive nahi"` |
| Tentative or later-phase feature shown Confirmed at field level | 2 | `EN-H08`, `HI-H03` (a second, settled feature in the same message) |

### B. Live v2.2 Held-Out (*seen set*, 18 Wrong Fields of 120 — from `eval/run_eval.test.ts`)
| Type | Count | IDs & Fields |
| :--- | :---: | :--- |
| Page wording missed | 6 | `EN-H02`, `EN-H07`, `EN-H09`, `HI-H03`, `HI-H04`, `HI-H09` |
| Content owner phrasing not recognised | 5 | `EN-H09`, `HI-H01`, `HI-H06`, `HI-H08`, `HI-H10` |
| Vague or relative deadline missed | 3 | `EN-H10`, `HI-H03`, `HI-H10` |
| Vague budget missed | 2 | `EN-H05`, `HI-H02` |
| Tentative or later-phase feature shown Confirmed at field level | 2 | `EN-H08`, `HI-H03` |

### C. Live v2.2 `eval/blind_10.json` (11 Wrong Fields of 60 — from `eval/run_eval.test.ts`)
- **False-Confirmed (`unclear` → `confirmed`, 5):** `EN-B03 features`, `EN-B04 pages`, `EN-B05 deadline`, `HI-B02 budget`, `HI-B03 pages`.
- **Missed (`confirmed`/`unclear` → `missing`, 6):** `EN-B01 features`, `EN-B02 deadline`, `EN-B04 content_owner`, `HI-B01 content_owner`, `HI-B04 pages`, `HI-B05 content_owner`.

*(Note: Do not tune directly against the held-out failure taxonomy.)*

---

## 3. QA Smoke-Test Matrix (8 Checks — Preserved from Samruddhi's Log)

| ID | Test Scenario | Execution Mode | Result | Notes |
| :--- | :--- | :--- | :---: | :--- |
| QA-1 | `"Build a modern website quickly"` → Review | Engine executed | **PASS** | `1` Confirmed (`deliverable:website`), `2` Unclear (`style:modern`, `deadline:quickly`), `5` Missing. |
| QA-2 | Blank `""` / `"hi"` input | Engine executed | **PASS** | No throw; both return `6` Missing checklist items cleanly. |
| QA-3 | `<img src=x onerror=alert(1)>` | Engine executed (Browser pending) | **PASS (engine) / Browser pending** | Engine preserves string verbatim as plain text. Verify zero alert popup in live Incognito browser. |
| QA-4 | `"No login, no payments needed"` | Engine executed | **PASS** | `0` confirmed features; both matched `negation_guard`. |
| QA-5 | Forwarded email (`From:`, `On Mon...`, `> quote`) | Engine executed | **PASS (minor bug)** | `strippedHeaderCount: 6`. Minor `[Sai]` bug logged: `deliverable` picked `'Portfolio'` inside parenthesized page list. |
| QA-6 | Keyboard-only Tab/Enter/Space full flow | Browser manual | **PENDING** | Verify on https://briefready-app-lyart.vercel.app/. |
| QA-7 | 375px mobile width + reload persistence | Browser manual | **PENDING** | Verify zero horizontal overflow and draft persistence (unless `Session only` is ON). |
| QA-8 | Copy Client Questions + Clear Data | Browser manual | **PENDING** | Verify clean plain-text paste into WhatsApp/Notepad and full state/storage reset. |

> **Security header check (pending):** `vercel.json` (`Content-Security-Policy: default-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`) currently exists on branch `feat/ui-p0-integrity` (`8ac2549`) and still needs to be merged to `develop` and verified on response headers at https://briefready-app-lyart.vercel.app/.

---

## 4. Dual-Labelling Agreement (Cohen's κ — Pending Manual Completion)

`cohenKappa()` and `confusion()` are implemented in `eval/metrics.ts`. Two teammates must label all 180 field decisions (`30 × 6`) independently **without** viewing existing `expected` labels, then fill:

- **Annotator 1:** Samruddhi Jagdale
- **Annotator 2:** `Pending`
- **Items dual-labelled:** `Pending / 30`
- **Disagreements count:** `Pending`
- **Cohen's κ:** `Pending`

---

## 5. Human Usability Tests (RQ3 — ≥ 5 Real Participants, Pending)

> **Honesty note:** No user-test numbers, timings, or ratings have been fabricated. Have 5 real participants scope 1 messy request both by hand and in BriefReady (alternate which goes first), record real time and `1–5` usefulness rating, and report `n=5` as feedback.

| Participant | First Method | Manual Brief Time | BriefReady Time | Question Usefulness (1–5) | Short Honest Comment |
| :--- | :---: | :---: | :---: | :---: | :--- |
| P1 | `Pending` | `Pending` | `Pending` | `Pending` | `Pending` |
| P2 | `Pending` | `Pending` | `Pending` | `Pending` | `Pending` |
| P3 | `Pending` | `Pending` | `Pending` | `Pending` | `Pending` |
| P4 | `Pending` | `Pending` | `Pending` | `Pending` | `Pending` |
| P5 | `Pending` | `Pending` | `Pending` | `Pending` | `Pending` |
