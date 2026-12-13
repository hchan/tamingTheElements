---
status: brainstorm
added: 2026-12-12
priority: low
---

# Doc drift left over from the window-8 and roster-24 fixes

Builder follow-ups from netcode-docs-rollback-window-8 and readme-roster-count-24, not edited there.

- **Files:** docs/MULTIPLAYER-DESIGN.md, tools/sim/run-match-types.ts, docs/BALANCE.md
- **Goal:** docs/MULTIPLAYER-DESIGN.md:581 (open-question row "against rollback window 6") says 8 (`ROLLBACK_WINDOW` in src/core/net/limits.ts); leave the :538 measurement row, it is historical. tools/sim/run-match-types.ts:13 comment "equal to RACES while RELEASED_ROSTER24 is empty" is stale now that all 12 roster-24 heroes are released. docs/BALANCE.md:11 "one of the 12 playable races" should say the original 12 races or 24 heroes; line 25 (66 pairs of the 12 races) stays, it is correct for the legacy roster.
- **Test:** extend tests/repo/netcode-doc-consts.test.ts to cover MULTIPLAYER-DESIGN.md:581 (no `window 6` outside measurement rows).
- **Acceptance:** comment and doc edits only; no src/core edits; the test fails on current docs.
