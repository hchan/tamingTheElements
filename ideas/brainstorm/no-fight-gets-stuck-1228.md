---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
---
# Find out whether any fight under the live rules can get stuck

## Goal

Drive real sim matches with random but legal inputs, all released heroes, team sizes 1, 2 and 3, and prove any state a
player would call broken: a hero who can never act again, a state that never ends, a match with no result, values out of
range, objects that pile up, a knocked-out hero that still acts.

## Files

- src/core/sim/sim-property-kit.ts
- src/core/sim/sim-property-checks.ts
- src/core/sim/fight-never-stuck.test.ts (only if the existing checks have a real gap)

## Acceptance

- Matches and ticks run are stated; each fault has a replayable case and a cause as file:line.
- Any new test can be shown to fail.
