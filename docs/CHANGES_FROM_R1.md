# Changes From Round 1 Proposal to Round 2 Build

> Team **The OverFitters** · BriefReady (HackTheFuture Round 2 — The Build)

| Round 1 Feature / Proposal Item | Planned Role | Round 2 Status | Notes & Honest Justification |
| :--- | :--- | :--- | :--- |
| Single pasted client request + locked verbatim source panel | Core MVP | **Done** | Implemented with exact `[start, end]` plain-text JSX slicing (`OriginalRequestPanel.tsx`). Zero `dangerouslySetInnerHTML`. |
| 3-state tags (`Confirmed` / `Unclear` / `Missing`) | Core MVP | **Done** | Paired Lucide icon + text label + color badges meeting WCAG 2.2 SC 1.4.1 (`ReviewCards.tsx`). |
| 7 regex edge-case rules + negation guard | Core MVP | **Done** | Implemented in `src/engine/rules.ts` with fresh RegExp instances, case-sensitive `comparison_ref` lookbehind, and clause-level negation guard (including Hinglish tuning). |
| Forwarded email header & quote stripper | Core MVP | **Done** | Implemented in `src/engine/normalize.ts`; returns `strippedHeaderCount` and keeps original text safe as inert plain text. |
| Fixed 6-item Missing-detection checklist | Core MVP | **Done** | `pages`, `features`, `content_owner`, `deadline`, `budget`, `definition_of_done` enforced in `src/engine/checklist.ts`. |
| Proof Lock 3-step quote verifier | Core MVP | **Done** | Mandatory final pass in `src/engine/proofLock.ts` inside `analyzeRequest.ts`. Unsupported quotes are logged in `rejectedQuotes[]` and downgraded to `missing`. |
| Editable brief, deliverables checklist & Copy Questions | Core MVP | **Done** | Implemented in `EditableBriefPanel.tsx` and `QuestionsPanel.tsx` with `"To be confirmed"` placeholders and plain-text copy. |
| `localStorage` + Session-only toggle + Clear Data | Core MVP | **Done** | Wrapped in `try/catch` with in-memory fallback (`src/utils/storage.ts`). Zero backend or accounts. |
| Built-in synthetic sample requests & question templates | Core MVP | **Done** | 4 synthetic samples in `src/data/samples.ts` and polite priority-ordered templates in `src/data/questionTemplates.ts`. |
| Optional BYO-key LLM layer (4 h) | Cut First | **Cut First** | Deliberately cut for Round 2 so the deterministic local-first MVP works offline with zero API failure risk, zero privacy leakage, and zero unverified claims. |
| 30-request evaluation corpus (15 EN + 15 Hinglish) | Research | **Done (30 / 30 synthetic)** | Anonymized synthetic corpus created in `eval/dataset_30_anonymized.json` (10 tuning / 20 held-out). Dual-labelling agreement (Cohen's κ) and ≥5 human usability tests require manual team completion — tracked honestly in `docs/TESTING_REPORT.md`. |
