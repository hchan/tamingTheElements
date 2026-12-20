---
status: done
added: 2026-12-20
size: S
priority: low
---

# status-ring-water-slow.spec is unguarded by the wait-guard test (filed 2026-12-20)

`tests/repo/e2e-status-view-wait-guard.test.ts` (from status-ring-nightly-recurrence-guard-1220) lists `status-ring-water-slow.spec.ts` in `KNOWN_UNGUARDED`: it reads `statusFx()...rings` without polling `statusFx() !== undefined` before the first `arena.step(`.

- Slice: add the poll to that spec, then drop it from `KNOWN_UNGUARDED`.
- Files: `tests/e2e/status-ring-water-slow.spec.ts`, `tests/repo/e2e-status-view-wait-guard.test.ts`. Run the spec via `pnpm e2e -- <spec>` (PC only).

## Outcome

status-ring-water-slow.spec.ts now polls statusFx() !== undefined (60 s) after every waitForArena, before the first arena.step(; KNOWN_UNGUARDED is empty. Guard test: tests/repo/e2e-status-view-wait-guard.test.ts (fails if the poll line is removed).
