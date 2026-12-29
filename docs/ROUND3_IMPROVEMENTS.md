# Round 3 Major Engineering Improvements (Documents Only)

> Committed roadmap for BriefReady (HackTheFuture Round 3) — three substantial engineering modules, kept unbuilt in Round 2.

## Quick Demo Acceptance Table (v2.2 Section 6)

| Improvement | Demo input | Expected output | Accepted when |
| :--- | :--- | :--- | :--- |
| **Paste Client Reply** | `"4 pages, live by 15 March"` pasted after the first review | Pages and Deadline move to Confirmed with quotes from turn 2 | Every change has a turn number, quote and undo |
| **Contradiction Alerts** | `"We need a 5 page website. Actually make it 7 pages."` Today both show Confirmed. | One alert quoting both, plus one question | No silent winner |
| **Scope Change Check** | Agreed brief, then `"can you also add payments?"` | `"New scope: payments"` and a polite reply | Baseline never changes without a click |

---

## 01. Paste Client Reply (Multi-Turn Reply Loop)
- **Problem:** Freelancers rarely get all missing answers in one message; they send clarifying questions and receive a messy follow-up reply on WhatsApp or email.
- **Technical Architecture:**
  - Introduce a `Turn` model (`turnId`, `sourceText`, `timestamp`, `role: 'initial' | 'reply'`) stored in browser `localStorage` alongside the brief snapshot.
  - Build a thread-state reconciliation engine (`src/engine/reconcileReply.ts`) that runs `analyzeRequest()` on the new reply, maps resolved fields back to prior `missing` / `unclear` items, and verifies each upgrade through `proofLock.ts` using the reply's exact `[start, end]` quote and `turnId`.
  - Maintain a diffable version history (`Turn 1 → Turn 2`) with one-click undo so freelancers can audit why a slot moved from red (`missing`) to green (`confirmed`).
- **Accepted When:** Every change has a turn number, quote, and undo.

## 02. Contradiction Alerts (Cross-Clause Conflict Detector)
- **Problem:** Real client messages frequently contradict themselves inside one message or across follow-up turns (e.g., `"We need a 5 page website. Actually make it 7 pages."`, *"ASAP"* vs *"no rush"*, or *"no login"* followed by *"member dashboard"*).
- **Technical Architecture:**
  - Build a structured constraint extractor producing normalized tuples `(field, polarity, value, quote, start, end, turnId)` for timeline urgency, calendar dates, budgets, page counts, and feature inclusions/exclusions.
  - Add a deterministic conflict matrix (`src/engine/contradictions.ts`) checking negation vs. inclusion, conflicting explicit dates/counts/urgency markers, and mutually incompatible budget ceilings vs. stated scope phrases.
  - Surface conflicts in an amber alert banner linking both verbatim quotes side-by-side plus a targeted tie-breaker client question.
- **Accepted When:** No silent winner — one alert quotes both sides plus one clarifying question.

## 03. Scope Change Check (Agreed-Brief Baseline Diff)
- **Problem:** After a project brief is agreed, informal follow-up requests (*"can you also add payments?"*) cause scope creep without clear visibility into what changed.
- **Technical Architecture:**
  - Add a **"Lock Baseline Snapshot"** action that serializes the agreed `confirmed` brief into an immutable baseline snapshot (`baselineVersion`, `lockedAt`, `items`).
  - Implement a baseline diff engine (`src/engine/scopeDiff.ts`) that parses any newly pasted follow-up message, compares extracted deliverables/features/pages/deadlines/budgets against the baseline snapshot, and classifies each difference as `unchanged`, `new_scope`, `modified_constraint`, or `removed`.
  - Generate a side-by-side **"Agreed vs. New Request"** diff panel with a polite, copy-ready scope-clarification reply reminding the client what is outside the agreed baseline.
- **Accepted When:** Baseline never changes without an explicit user click.
