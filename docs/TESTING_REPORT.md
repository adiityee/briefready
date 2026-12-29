# BriefReady — QA & Evaluation Testing Report (Round 2)

> Product, Data & Research Lead: **Samruddhi Jagdale** (`@Samruddhi-2746`)
> Engine tested: `src/engine/analyzeRequest.ts` on branch `develop` (commit `d7fda5c`, with Proof Lock & QA tuning merged).
> Dataset: `eval/dataset_30_anonymized.json` (`20` held-out requests: `10` English + `10` Hinglish; `120` field-level decisions across the 6 checklist slots).

---

## 1. Held-Out Evaluation Summary (RQ1 & RQ2 — Real Engine Output)

Full machine-readable table saved in [`eval/score_summary.csv`](../eval/score_summary.csv).

### Exact-Quote Safety (RQ2)
- **Exact-Quote Rate (Combined Held-Out):** **100.0% (`102 / 102`)** — every `confirmed` and `unclear` item returned exact `[start, end]` offsets matching `originalText.slice(start, end) === quote`.
- **Field-Level False-Confirmed Rate:**
  - English held-out: **4.8% (`1 / 21`)**
  - Hinglish held-out: **6.7% (`1 / 15`)**
  - Combined held-out: **5.6% (`2 / 36`)**

> **Note on the 2 field-level false-Confirmed flags (`EN-H08`, `HI-H03`):** Both occurred because the message contained *both* a Confirmed feature (`booking` / `contact form`) and an Unclear/negated feature (`payments in Phase 2` / `Login ki zarurat nahi hai`). Under conservative field-level aggregation (if a field contains any `unclear` span, treat the slot as `unclear`), these would count differently; neither was a hallucinated quote.

### Classification Metrics by Language (RQ1)

| Subset | Label | TP | FP | FN | Precision | Recall | F1 |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **English held-out** (10 req / 60 decisions) | `confirmed` | 20 | 1 | 3 | 95.2% | 87.0% | 90.9% |
| English held-out | `unclear` | 8 | 0 | 4 | 100.0% | 66.7% | 80.0% |
| English held-out | `missing` | 25 | 6 | 0 | 80.6% | 100.0% | 89.3% |
| **Hinglish held-out** (10 req / 60 decisions) | `confirmed` | 14 | 1 | 5 | 93.3% | 73.7% | 82.4% |
| Hinglish held-out | `unclear` | 5 | 0 | 7 | 100.0% | 41.7% | 58.8% |
| Hinglish held-out | `missing` | 29 | 11 | 0 | 72.5% | 100.0% | 84.1% |
| **Combined held-out** (20 req / 120 decisions) | `confirmed` | 34 | 2 | 8 | 94.4% | 81.0% | 87.2% |
| Combined held-out | `unclear` | 13 | 0 | 11 | 100.0% | 54.2% | 70.3% |
| Combined held-out | `missing` | 54 | 17 | 0 | 76.1% | 100.0% | 86.4% |

**Key takeaway:** Precision on `unclear` is **100%** across both languages (zero false alarms), while Hinglish recall is lower (`41.7%` on `unclear`, `73.7%` on `confirmed`) as expected for a deterministic rule engine — directly justifying the manual Tag Override UI and multi-turn roadmap.

---

## 2. QA Smoke-Test Matrix (8 Checks)

Engine-level checks (`QA-1`–`QA-5`) were executed directly against `analyzeRequest()` from `develop`. Browser/UI checks (`QA-6`–`QA-8` and DOM rendering for `QA-3`) require a live browser run on the merged Vercel preview URL before final release.

| ID | Test Scenario | Execution Mode | Result | Notes |
| :--- | :--- | :--- | :---: | :--- |
| QA-1 | `"Build a modern website quickly"` → Review | Engine executed | **PASS** | `1` Confirmed (`deliverable:website`), `2` Unclear (`style:modern`, `deadline:quickly`), `5` Missing (`pages`, `features`, `content_owner`, `budget`, `definition_of_done`). |
| QA-2 | Blank `""` / `"hi"` input | Engine executed | **PASS** | No throw; both return `6` Missing checklist items cleanly. |
| QA-3 | `<img src=x onerror=alert(1)>` | Engine executed (Browser pending) | **PASS (engine) / Manual UI check pending** | Engine preserves string verbatim as plain text with `6` Missing items. Verify zero alert popup in live browser. |
| QA-4 | `"No login, no payments needed"` | Engine executed | **PASS** | `0` confirmed features; both matched `negation_guard` (`No login`, `no payments`). |
| QA-5 | Forwarded email (`From:`, `On Mon...`, `> quote`) | Engine executed | **PASS (minor bug)** | `strippedHeaderCount: 6`; extracted `4-page`, `Home, Services, Portfolio, Contact`, `contact form`, `We will provide all text and logo`, `15 February 2027`, `₹30,000`. See minor bug below. |
| QA-6 | Keyboard-only Tab/Enter/Space full flow | Browser manual | **PENDING** | Run on Vercel Preview URL / Incognito after merging Aditi's UI PRs into `develop`. |
| QA-7 | 375px mobile width + reload persistence | Browser manual | **PENDING** | Verify zero horizontal overflow and draft persistence (unless `Session only` is ON). |
| QA-8 | Copy Client Questions + Clear Data | Browser manual | **PENDING** | Verify clean plain-text paste into WhatsApp/Notepad and full state/storage reset. |

---

## 3. Real Bugs / Improvements Logged

- **`[Sai]` Minor extractor bug in QA-5:** On `"4-page website (Home, Services, Portfolio, Contact)"`, `deliverable` extracted `'Portfolio'` (from the parenthesized page list) instead of `'website'`.
- **`[Sai]` Hinglish recall gap (RQ1):** Rule engine misses some Hinglish phrasing (e.g., *"jaldi"*, *"abhi decide nahi hua"*, *"baad mein"*). Keep documented as known limitation; optionally expand tuning rules only from the `tuning` split.
- **`[Aditi]` UI integration sync:** `origin/main` has Aditi's Day 1–3 UI PRs while `origin/develop` has Sai's Day 1–4 engine PRs — ensure both branches are merged cleanly so the Vercel Production URL wires real `analyzeRequest()`, `SAMPLE_REQUESTS`, and `QUESTION_TEMPLATES`.

---

## 4. Dual-Labelling Agreement (Cohen's κ — Fill Manually)

- **Annotator 1:** Samruddhi Jagdale
- **Annotator 2:** `[INSERT_TEAMMATE_NAME]`
- **Items dual-labelled:** `[INSERT_N / 30]`
- **Observed agreement ($p_o$):** `[PENDING]`
- **Cohen's κ:** `[PENDING]`

---

## 5. Human Usability Tests (RQ3 — ≥ 5 Real Participants)

> **Honesty note:** No user-test numbers have been fabricated. Have 5 classmates/freelancers scope 1 messy request on the live Vercel URL and paste real timings & ratings below before Day-4 submission.

| Participant | Role (e.g., Student / Freelancer) | Manual Brief Time | BriefReady Time | Question Usefulness (1–5) | Short Honest Comment |
| :--- | :--- | :---: | :---: | :---: | :--- |
| P1 | [PENDING] | [PENDING] | [PENDING] | [PENDING] | [PENDING] |
| P2 | [PENDING] | [PENDING] | [PENDING] | [PENDING] | [PENDING] |
| P3 | [PENDING] | [PENDING] | [PENDING] | [PENDING] | [PENDING] |
| P4 | [PENDING] | [PENDING] | [PENDING] | [PENDING] | [PENDING] |
| P5 | [PENDING] | [PENDING] | [PENDING] | [PENDING] | [PENDING] |
