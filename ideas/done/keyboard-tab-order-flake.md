---
status: done
priority: medium
added: 2026-11-30
---

# keyboard.spec 'tab order follows' flake (save-import status race)

Seen once (picker-bar-versus-partner-slot-red-1130): tests/e2e/keyboard.spec.ts:46 failed with status text "Invalid JSON: ... position 148" instead of "Save written." in `seedViaGameMaster`, passed on retry.

Cause: the Save JSON editor's first async read (IndexedDB) can resolve between Playwright `fill()` focusing the textarea and inserting text, so the stored JSON is appended to the typed JSON. The source guard (`touched` set on focus, keyboard-save-focus-guard-dom) is on main, but the e2e was never re-verified.

Plan: verify with `--repeat-each 10` via the router; if still racy, make `seedViaGameMaster` wait deterministically for the editor's first read to settle before `fill()`.

## Progress (2026-11-30)

- Spec read: no further spec race found; `seedViaGameMaster` waits on the "Save written." status and `seededMenu` waits on the h1; the first-entry focus is set in a microtask during mount. The only known race (read resolving between fill()'s focus and insert) is guarded in src/ui/screens/game-master.ts.
- DONE (see Result below, 10/10 green): repeat verification. `pnpm e2e -- tests/e2e/keyboard.spec.ts -g 'tab order follows' --repeat-each 10` ended exit 95 on the PC (job 20261130-105743-short-7a377c, load 52, no JSON report); rerun when the PC is quiet. If it still flakes, wait in `seedViaGameMaster` for the editor's first read to settle before `fill()`.

## Progress (2026-11-30, second attempt)

- `pnpm e2e -- tests/e2e/keyboard.spec.ts --repeat-each 10` (80 tests, classed as the full lane) ended exit 94: PC unreachable (ssh connection reset on port 22 for ~13 min, queued behind the running full run), no report. `e2e ran on: PC (queue job raw-20261130-122007-full-7a7194, full lane) -> exit 94`.
- Superseded by the Result below: was to rerun when `pnpm pc:probe` is healthy. No source or spec change made.

## Result (2026-11-30, third attempt): CLOSED, green 10/10

- `pnpm e2e -- tests/e2e/keyboard.spec.ts -g 'tab order follows' --repeat-each 10` passed 10/10, no flakes, no retries. `e2e ran on: PC (job 20261130-155559-short-fabee7, short lane) -> exit 0`.
- The source guard (`touched` on focus in src/ui/screens/game-master.ts) holds; no change to `seedViaGameMaster` needed. Re-open if the "Invalid JSON" status reappears.

## Outcome

Done. `tests/e2e/keyboard.spec.ts -g 'tab order follows' --repeat-each 10` passed 10/10 on the PC (job 20261130-155559-short-fabee7, exit 0); the source guard in src/ui/screens/game-master.ts holds and no spec change was needed. The earlier "OPEN slice" bullets were stale.
