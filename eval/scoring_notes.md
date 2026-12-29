# BriefReady Evaluation & Dual-Labelling Guide

## 1. Corpus Design (`eval/dataset_30_anonymized.json`)
- **Total Size:** 30 realistic, anonymized web-project requests (`15` English + `15` Hinglish).
- **Strict Split:**
  - `tuning` (10 items: `EN-T01..T05`, `HI-T01..T05`): May be inspected during development to tune regex edge cases and Proof Lock guards.
  - `held_out` (20 items: `EN-H01..H10`, `HI-H01..H10`): Kept untouched until final Day-3 evaluation scoring so metrics reflect honest generalization.
- **Privacy / PII Guard:** Every entry uses `sourceType: "anonymized_synthetic"`. Zero real client names, phone numbers, email addresses, or private URLs are committed.

## 2. Independent Dual-Labelling Protocol
1. Two teammates (e.g., Samruddhi Jagdale and Sai Patil or Aditi Patil) independently label each of the 6 checklist fields (`pages`, `features`, `content_owner`, `deadline`, `budget`, `definition_of_done`) as:
   - `confirmed`: Explicitly settled with concrete, verifiable wording in the message (no vagueness, no tentative phrasing, no negation).
   - `unclear`: Mentioned in a vague, relative, open-ended, minimized, tentative, or negated way that still needs client confirmation.
   - `missing`: Not stated at all in the message.
2. **Disagreement Resolution:** Compare both label sheets item-by-item before looking at engine output. Discuss ambiguous cases (especially Hinglish phrasing like *"nahi chahiye"* or *"baad mein"*) and record the agreed gold label.
3. **Inter-Annotator Agreement (Cohen's κ):**
   $$\kappa = \frac{p_o - p_e}{1 - p_e}$$
   - `p_o` = observed agreement proportion across all `items × 6` field labels.
   - `p_e` = expected chance agreement computed from each annotator's marginal distribution over `{confirmed, unclear, missing}`.
   - Target benchmark: $\kappa \ge 0.75$ before treating gold labels as stable.

## 3. Research Questions & Metrics
- **RQ1 — Classification Quality:** Compute per-label **Precision**, **Recall**, and **F1** separately for:
  - English held-out (`10` requests × `6` fields = `60` decisions)
  - Hinglish held-out (`10` requests × `6` fields = `60` decisions)
  - Combined held-out (`20` requests × `6` fields = `120` decisions)
- **RQ2 — Proof Lock Grounding Safety:**
  - **False-Confirmed Rate:** Count of fields predicted `confirmed` when the gold label is `unclear` or `missing`, divided by total predicted `confirmed` (lower is better; target = `0%`).
  - **Exact-Quote Rate:** Count of `confirmed` + `unclear` items where `originalText.slice(start, end) === quote`, divided by total `confirmed` + `unclear` items (target = `100%`).
- **RQ3 — Practical Usability (Human Tests):**
  - Measure time-to-finished-brief with BriefReady vs. writing manually, plus a `1–5` usefulness rating on the generated clarifying questions from ≥ 5 real participants.
  - Record only actual observed numbers in `docs/TESTING_REPORT.md` — never estimate or fabricate feedback.

## 4. Honesty Rule
Report exact sample counts, failures, and Hinglish/paraphrase misses transparently. On deterministic rule engines, lower recall on unseen Hinglish wording is expected and motivates both the manual tag override UI and the Round 3 roadmap.
