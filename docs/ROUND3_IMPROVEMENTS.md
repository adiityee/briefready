# Round 3 Major Engineering Improvements

> Committed roadmap for BriefReady (HackTheFuture Round 3) — three substantial engineering modules, not cosmetic tweaks.

## 01. Paste Client Reply (Multi-Turn Reply Loop)
- **Problem:** Freelancers rarely get all missing answers in one message; they send clarifying questions and receive a messy follow-up reply on WhatsApp or email.
- **Technical Architecture:**
  - Introduce a `Turn` model (`turnId`, `sourceText`, `timestamp`, `role: 'initial' | 'reply'`) stored in browser `localStorage` alongside the brief snapshot.
  - Build a thread-state reconciliation engine (`src/engine/reconcileReply.ts`) that runs `analyzeRequest()` on the new reply, maps resolved fields back to prior `missing` / `unclear` items, and verifies each upgrade through `proofLock.ts` using the reply's exact `[start, end]` quote and `turnId`.
  - Maintain a diffable version history (`Turn 1 → Turn 2`) with one-click undo so freelancers can audit why a slot moved from red (`missing`) to green (`confirmed`).
- **Measurable Deliverable:** Multi-turn brief evolution UI showing Turn-attributed quotes, resolved-count delta, and undoable history trail.

## 02. Contradiction Alerts (Cross-Clause Conflict Detector)
- **Problem:** Real client messages frequently contradict themselves inside one message or across follow-up turns (e.g., *"ASAP"* vs *"no rush"*, two conflicting launch dates, or *"no login"* followed by *"member dashboard"*).
- **Technical Architecture:**
  - Build a structured constraint extractor producing normalized tuples `(field, polarity, value, quote, start, end, turnId)` for timeline urgency, calendar dates, budgets, and feature inclusions/exclusions.
  - Add a deterministic conflict matrix (`src/engine/contradictions.ts`) checking:
    1. Negation vs. inclusion (`"no login"` vs. `"user dashboard"` / `"login"`).
    2. Conflicting explicit dates or urgency markers (`"ASAP"` vs. `"no rush"` / `"next quarter"`).
    3. Mutually incompatible budget ceilings vs. stated scope phrases.
  - Surface conflicts in an amber alert banner linking both verbatim quotes side-by-side plus a targeted tie-breaker client question.
- **Measurable Deliverable:** Zero silent overwrites on conflicting instructions; every detected contradiction cites both exact quotes and generates a copy-ready tie-breaker question.

## 03. Scope Change Check (Agreed-Brief Baseline Diff)
- **Problem:** After a project brief is agreed, informal follow-up requests (*"by the way, can you also add payments?"*) cause scope creep without clear visibility into what changed.
- **Technical Architecture:**
  - Add a **"Lock Baseline Snapshot"** action that serializes the agreed `confirmed` brief into an immutable baseline snapshot (`baselineVersion`, `lockedAt`, `items`).
  - Implement a baseline diff engine (`src/engine/scopeDiff.ts`) that parses any newly pasted follow-up message, compares extracted deliverables/features/pages/deadlines/budgets against the baseline snapshot, and classifies each difference as `unchanged`, `new_scope`, `modified_constraint`, or `removed`.
  - Generate a side-by-side **"Agreed vs. New Request"** diff panel with a polite, copy-ready scope-clarification reply reminding the client what is outside the agreed baseline.
- **Measurable Deliverable:** End-to-end diff view highlighting newly introduced scope items and producing a ready-to-send change-request confirmation message.
