---
status: done
priority: medium
added: 2026-12-12
---

# archon-stale-items-tick

## Problem

Three Archon ideas still listed shipped work as open: the renderer `alphaPm` fade (special-piece-behaviours slice C), the trap painters for kind 6 (adept-minion-foundation) and the ally-heal half of slice C (freeze-heal-remove).

## Proposed fix

Verify each against the code and tick it with a citation: `falloffAlphaPm` in `src/core/sim/view.ts:285`; `paintTrap` returns false for kind 6; `ideas/done/support-bench-heal.md` done. Add one explicit kind 6 test.

## Test

`src/game/fx/trap-paint.test.ts` (kind 6 paints nothing, no throw); `tests/repo/ideas-*`.

## Progress

- 2026-12-12: done. All three ticked; nothing else changed. Real remaining work stays in the three source ideas.
