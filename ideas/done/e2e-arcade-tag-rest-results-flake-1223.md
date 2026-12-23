---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: bug
---

# arcade-tag-rest.spec.ts:15 flake: #arcadeResults not visible

Nightly full run at 52f2ba7 (2026-12-23, passed): `arcade-tag-rest.spec.ts:15` failed on the first attempt with
`expect(locator('#arcadeResults')).toBeVisible()`, locator not found within 10000 ms; the retry passed.
Base: the queued trim branch worktree-agent-afa50760cf81ea2d5 (shared page, blind reads).

## Plan
Repeat 8x with retries 0 before any change, find which round end the 3v3 test steps past blind, fix in the spec
(no timeout raise, no waitForTimeout).

## Outcome
Not reproduced: before 8/8 green (PC e2e 20261223-095451-short-35492b, sha 3c25f4a), after 8/8 green (PC e2e
20261223-101522-short-42fed9, sha d311cef). The fix is UNPROVEN, so no docs/QA-REGRESSIONS.md row. Hardening kept
in tests/e2e/arcade-tag-rest.spec.ts (3v3 test): each KO asserts an active, new, living foe, because
`arena.setHp` on a missing or KO'd id is a silent no-op and the round (hence #arcadeResults) would then never come.
Results mount 1200 ms of wall clock after the final KO (src/game/scenes/arena-match-end.ts), so no src cause seen.
Earlier stress: arcade-tag:108 20/20 (ideas/done/e2e-load-flakes-stress-1221.md), i.e. a load flake.
