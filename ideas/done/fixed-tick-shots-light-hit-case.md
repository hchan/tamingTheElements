---
status: done
added: 2026-11-29
sim: no | size: S
blocked-by: none
---

# Re-add a light-hit case to the fixed-tick shots spec

Goal: the light-hit case was dropped when headless-hit-burst-shots.spec.ts was deduped into tests/e2e/headless-fixed-tick-shots.spec.ts (its 140 px gap was too far for the blow to land). Re-add it with a closer gap so the light-hit streak, hit-stop and shake frames are covered next to the super case. See [qa-hit-feel-r34-r40](../brainstorm/qa-hit-feel-r34-r40.md).

Progress (2026-11-29, stale sweep): shipped; see the merge commit for (fixed-tick-shots-light-hit-case) on main.
