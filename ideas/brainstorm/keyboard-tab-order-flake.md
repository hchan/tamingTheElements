---
status: idea
added: 2026-11-30
---

# keyboard.spec 'tab order follows' flake (save-import status race)

Seen once (picker-bar-versus-partner-slot-red-1130): tests/e2e/keyboard.spec.ts:46 failed with status text "Invalid JSON: ... position 148" instead of "Save written." in `seedViaGameMaster`, passed on retry.

Cause: the Save JSON editor's first async read (IndexedDB) can resolve between Playwright `fill()` focusing the textarea and inserting text, so the stored JSON is appended to the typed JSON. The source guard (`touched` set on focus, keyboard-save-focus-guard-dom) is on main, but the e2e was never re-verified.

Plan: verify with `--repeat-each 10` via the router; if still racy, make `seedViaGameMaster` wait deterministically for the editor's first read to settle before `fill()`.

## Progress (2026-11-30)

- Spec read: no further spec race found; `seedViaGameMaster` waits on the "Save written." status and `seededMenu` waits on the h1; the first-entry focus is set in a microtask during mount. The only known race (read resolving between fill()'s focus and insert) is guarded in src/ui/screens/game-master.ts.
- OPEN slice: repeat verification. `pnpm e2e -- tests/e2e/keyboard.spec.ts -g 'tab order follows' --repeat-each 10` ended exit 95 on the PC (job 20261130-105743-short-7a377c, load 52, no JSON report); rerun when the PC is quiet. If it still flakes, wait in `seedViaGameMaster` for the editor's first read to settle before `fill()`.
