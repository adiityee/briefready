# Round 3 Major Engineering Improvements (UNBUILT — Reserved for Round 3)

> **Status: UNBUILT / Reserved for Round 3.**  
> None of the three modules below exist in the Round 2 `v2.2-round2` build (`https://briefready-app-lyart.vercel.app/`). They are documented here as BriefReady's committed engineering roadmap for HackTheFuture Round 3.

## Quick Demo Acceptance Table (Unbuilt Round 3 Specifications)

| Improvement | Problem | Demo input | Expected output | Accepted when |
| :--- | :--- | :--- | :--- | :--- |
| **Paste Client Reply** | Freelancers rarely get all missing answers in one message; follow-up replies arrive later on WhatsApp or email without updating the brief safely. | `"4 pages, live by 15 March"` pasted after the first review | Pages and Deadline move to Confirmed with quotes from turn 2 | Every change has a turn number, quote, and undo. |
| **Contradiction Alerts** | Real client messages contradict themselves within a single request or across turns, and today both conflicting statements can appear Confirmed silently. | `"We need a 5 page website. Actually make it 7 pages."` (today both show Confirmed) | One alert quoting both, plus one question | No silent winner. |
| **Scope Change Check** | After a brief is agreed, casual follow-up requests introduce scope creep without clear visibility into what changed from the locked agreement. | Agreed brief, then `"can you also add payments?"` | `"New scope: payments"` and a polite reply | Baseline never changes without a click. |

---

## 01. Paste Client Reply (Multi-Turn Reply Loop) — *UNBUILT*
- **Problem:** Freelancers rarely get all missing answers in one message; they send clarifying questions and receive a messy follow-up reply on WhatsApp or email.
- **Technical Architecture (Planned):**
  - Introduce a `Turn` model (`turnId`, `sourceText`, `timestamp`, `role: 'initial' | 'reply'`) stored in browser `localStorage` alongside the brief snapshot.
  - Build a thread-state reconciliation engine (`src/engine/reconcileReply.ts`) that runs `analyzeRequest()` on the new reply, maps resolved fields back to prior `missing` / `unclear` items, and verifies each upgrade through `proofLock.ts` using the reply's exact `[start, end]` quote and `turnId`.
  - Maintain a diffable version history (`Turn 1 → Turn 2`) with one-click undo so freelancers can audit why a slot moved from red (`missing`) to green (`confirmed`).
- **Demo input:** `"4 pages, live by 15 March"` pasted after the first review.
- **Expected output:** Pages and Deadline move to Confirmed with quotes from turn 2.
- **Accepted when:** Every change has a turn number, quote, and undo.

## 02. Contradiction Alerts (Cross-Clause Conflict Detector) — *UNBUILT*
- **Problem:** Real client messages frequently contradict themselves inside one message or across follow-up turns (e.g., `"We need a 5 page website. Actually make it 7 pages."`, *"ASAP"* vs *"no rush"*, or *"no login"* followed by *"member dashboard"*). Today both can show Confirmed.
- **Technical Architecture (Planned):**
  - Build a structured constraint extractor producing normalized tuples `(field, polarity, value, quote, start, end, turnId)` for timeline urgency, calendar dates, budgets, page counts, and feature inclusions/exclusions.
  - Add a deterministic conflict matrix (`src/engine/contradictions.ts`) checking negation vs. inclusion, conflicting explicit dates/counts/urgency markers, and mutually incompatible budget ceilings vs. stated scope phrases.
  - Surface conflicts in an amber alert banner linking both verbatim quotes side-by-side plus a targeted tie-breaker client question.
- **Demo input:** `"We need a 5 page website. Actually make it 7 pages."` (today both show Confirmed).
- **Expected output:** One alert quoting both, plus one question.
- **Accepted when:** No silent winner.

## 03. Scope Change Check (Agreed-Brief Baseline Diff) — *UNBUILT*
- **Problem:** After a project brief is agreed, informal follow-up requests (*"can you also add payments?"*) cause scope creep without clear visibility into what changed.
- **Technical Architecture (Planned):**
  - Add a **"Lock Baseline Snapshot"** action that serializes the agreed `confirmed` brief into an immutable baseline snapshot (`baselineVersion`, `lockedAt`, `items`).
  - Implement a baseline diff engine (`src/engine/scopeDiff.ts`) that parses any newly pasted follow-up message, compares extracted deliverables/features/pages/deadlines/budgets against the baseline snapshot, and classifies each difference as `unchanged`, `new_scope`, `modified_constraint`, or `removed`.
  - Generate a side-by-side **"Agreed vs. New Request"** diff panel with `"New scope: payments"` and a polite, copy-ready scope-clarification reply reminding the client what is outside the agreed baseline.
- **Demo input:** Agreed brief, then `"can you also add payments?"`.
- **Expected output:** `"New scope: payments"` and a polite reply.
- **Accepted when:** Baseline never changes without a click.
