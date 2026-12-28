# BriefReady — Workspace Rules (Team The OverFitters)

## Architecture & Scope Guardrails
- Core principle: Proof Lock (quote-verified scope). Never invent scope details; every Confirmed or Unclear item must cite an exact verbatim substring (`originalText.slice(start, end) === quote`). Unsupported claims drop to `missing`.
- Fixed 6-item Missing checklist: `pages`, `features`, `content_owner`, `deadline`, `budget`, `definition_of_done`.
- Local-first static React 18 + Vite + TypeScript + Tailwind CSS + Lucide Icons app. Zero backend, zero accounts, zero bundled API keys.
- Optional BYO-key LLM layer is CUT FIRST (off by default, key held in memory only). Do not build it until core MVP + tests pass.

## Strict Security & Accessibility
- Render pasted client messages strictly as JSX plain text. Never use `dangerouslySetInnerHTML` or `innerHTML`.
- Every Confirmed / Unclear / Missing badge must pair an icon + text label + color (WCAG 2.2 SC 1.4.1) and remain keyboard-navigable with visible `:focus-visible` outlines.
- Wrap all `localStorage` access in `try/catch` with in-memory fallback.

## Team Folder Ownership (Do NOT edit outside the active role's lane)
- Aditi Patil (Frontend/Repo): `src/components/`, `src/utils/`, `src/App.tsx`, `src/main.tsx`, `src/index.css`, `.github/`
- Sai Patil (Core Logic): `src/engine/`, `tests/`
- Samruddhi Jagdale (Data/QA/Docs): `src/data/`, `eval/`, `docs/`, `README.md`
- Shared contract (`src/types/brief.ts`): Frozen after Day 1; ask before modifying.

## Git & Verification Rules
- Never commit or push directly to `main` or `develop`. Always work on a feature branch (`feat/ui-*`, `feat/core-*`, `feat/data-*`, `docs/*`).
- Before finishing any task, run and verify: `npm run typecheck`, `npm run test -- --run`, and `npm run build`.
- Never commit `.env` files, API keys, or un-anonymized client chats/PII.