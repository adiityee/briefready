# BriefReady — QA & Evaluation Testing Report (Round 2, v2.2)

> Product, Data & Research Lead: **Samruddhi Jagdale** (`@Samruddhi-2746`)
> Engine baseline merged on `develop` (`2885dac`, including `src/engine/uncertainty.ts` + 80 passing Vitest tests on `feat/eval-runner`).

---

## 1. Three-Column Evaluation Summary (RQ1 & RQ2 — Real Engine Output)

Reproducible via `eval/run_eval.test.ts` (on branch `feat/eval-runner`):
```powershell
$env:WRITE_EVAL="1"; npx vitest --run eval/run_eval; Remove-Item Env:WRITE_EVAL
```

| Metric | v2.0 Held-Out (`eval/score_summary.csv`, 20 req) | v2.2 Held-Out (*seen set, not blind*, 20 req) | v2.2 Blind-10 (`eval/blind_10.json`, 10 req) |
| :--- | :---: | :---: | :---: |
| **Total Decisions (req × 6 fields)** | 120 | 120 | 60 |
| **Exact-Quote Rate** | **100.0% (`102/102`)** | **100.0% (`102/102`)** | **100.0% (`43/43`)** |
| **False-Confirmed Rate** | `5.6%` (`2/36`) | `5.6%` (`2/36`) | `26.3%` (`5/19`) |
| **Combined `confirmed` F1** | `87.2%` | `87.2%` | `73.7%` |
| **Combined `unclear` F1** | `70.3%` | `70.3%` | `60.0%` |
| **Combined `missing` F1** | `86.4%` | `86.4%` | `87.1%` |

> **Honesty notes:**
> 1. Scoring rule kept consistent: *any Confirmed span makes the field Confirmed* (switching this mid-way would artificially hide the 2 mixed-feature false-Confirmed cases without improving the product).
> 2. `eval/blind_10.json` was generated on `feat/eval-runner` prior to any Hinglish rule tuning; Samruddhi should replace or review those 10 messages before final submission so they reflect her own independent phrasing.
> 3. Detailed per-language (`en` / `hinglish` / `combined`) CSVs are saved in `eval/score_summary.csv` (frozen v2.0), `eval/score_summary_latest.csv`, and `eval/score_summary_blind10.csv`.

---

## 2. Failure Taxonomy (v2.0 Held-Out, 19 Wrong Fields of 120)

| Type | Count | Examples |
| :--- | :---: | :--- |
| Content owner phrasing not recognised | 5 | `"Content aur photos hum share karenge"`, `"Copy images client dega"`, `"ready with our marketing lead"` |
| Page wording missed | 6 | Single-page and Hinglish page descriptions, `"and so on"` |
| Vague or relative deadline missed | 4 | `"jaldi"`, `"month-end"`, `"Christmas se pehle"` |
| Vague budget missed | 2 | `"nothing too expensive"`, `"Zyada expensive nahi"` |
| Tentative or later-phase feature shown Confirmed at field level | 2 | `EN-H08`, `HI-H03` (a second, settled feature in the same message) |

*(Note: Sai should not tune directly against the held-out failure taxonomy.)*

---

## 3. QA Smoke-Test Matrix (8 Checks)

| ID | Test Scenario | Execution Mode | Result | Notes |
| :--- | :--- | :--- | :---: | :--- |
| QA-1 | `"Build a modern website quickly"` → Review | Engine executed | **PASS** | `1` Confirmed (`deliverable:website`), `2` Unclear (`style:modern`, `deadline:quickly`), `5` Missing. |
| QA-2 | Blank `""` / `"hi"` input | Engine executed | **PASS** | No throw; both return `6` Missing checklist items cleanly. |
| QA-3 | `<img src=x onerror=alert(1)>` | Engine executed (Browser pending) | **PASS (engine) / Browser pending** | Engine preserves string verbatim as plain text. Verify zero alert popup in live Incognito browser. |
| QA-4 | `"No login, no payments needed"` | Engine executed | **PASS** | `0` confirmed features; both matched `negation_guard`. |
| QA-5 | Forwarded email (`From:`, `On Mon...`, `> quote`) | Engine executed | **PASS (minor bug)** | `strippedHeaderCount: 6`. Minor `[Sai]` bug logged: `deliverable` picked `'Portfolio'` inside parenthesized page list. |
| QA-6 | Keyboard-only Tab/Enter/Space full flow | Browser manual | **PENDING** | Verify on live Production Vercel URL. |
| QA-7 | 375px mobile width + reload persistence | Browser manual | **PENDING** | Verify zero horizontal overflow and draft persistence (unless `Session only` is ON). |
| QA-8 | Copy Client Questions + Clear Data | Browser manual | **PENDING** | Verify clean plain-text paste into WhatsApp/Notepad and full state/storage reset. |

---

## 4. Dual-Labelling Agreement (Cohen's κ — Pending Manual Completion)

`cohenKappa()` and `confusion()` are implemented in `eval/metrics.ts` (branch `feat/eval-runner`). Two teammates must label all 180 field decisions (`30 × 6`) independently **without** viewing existing `expected` labels, then fill:

- **Annotator 1:** Samruddhi Jagdale
- **Annotator 2:** `[PENDING]`
- **Items dual-labelled:** `[PENDING / 30]`
- **Disagreements count:** `[PENDING]`
- **Cohen's κ:** `[PENDING]`

---

## 5. Human Usability Tests (RQ3 — ≥ 5 Real Participants, Pending)

> **Honesty note:** No user-test numbers have been fabricated. Have 5 real participants scope 1 messy request both by hand and in BriefReady (alternate which goes first), record real time and `1–5` usefulness rating, and report `n=5` as feedback.

| Participant | First Method | Manual Brief Time | BriefReady Time | Question Usefulness (1–5) | Short Honest Comment |
| :--- | :---: | :---: | :---: | :---: | :--- |
| P1 | `[PENDING]` | `[PENDING]` | `[PENDING]` | `[PENDING]` | `[PENDING]` |
| P2 | `[PENDING]` | `[PENDING]` | `[PENDING]` | `[PENDING]` | `[PENDING]` |
| P3 | `[PENDING]` | `[PENDING]` | `[PENDING]` | `[PENDING]` | `[PENDING]` |
| P4 | `[PENDING]` | `[PENDING]` | `[PENDING]` | `[PENDING]` | `[PENDING]` |
| P5 | `[PENDING]` | `[PENDING]` | `[PENDING]` | `[PENDING]` | `[PENDING]` |
