---
status: done
added: 2026-12-12
priority: medium
---

# Nightly red: turn-flip-shots "turn flip squashes the hero mid-flip and restores it after 90 ms"

Nightly job 20261212-101447-full-c1ba55 failed `tests/e2e/turn-flip-shots.spec.ts`. Diagnose and fix without editing `src/game/assets/native-facing.ts` (audited elsewhere; report if the cause is there). Non-sim.

## Findings
(see the builder report / commit)
Root cause (nightly output.log): not an assertion failure. "Test timeout of 60000ms exceeded" inside the settle loop's `frame()` (rAF x2) at spec line 42; the spec takes 28 s on a quiet PC lane but exceeded the 60 s default in the 3.8 h full run (1.1 m). No timing or facing logic fault; native-facing.ts not involved. Fix: `test.setTimeout(240_000)`, like ambient-weather.spec.ts.

Evidence (2026-12-12): fix on main, `test.setTimeout(240_000)` at tests/e2e/turn-flip-shots.spec.ts:14 (commit 0ffdca0cf).
