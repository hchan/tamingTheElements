---
status: done
added: 2026-11-27
priority: medium
---

# Run Away: short invulnerable start

From QA r110 #3 (see [qa-r110-findings](../done/qa-r110-findings.md) and the r108 wall-stop in [qa-r108-findings](../done/qa-r108-findings.md)).

Shipped: a Run Away stops on an axis with less than `RUN_EDGE_PX` of room to the wall (`src/core/data/arcade.ts`, `src/core/sim/systems/arcade/run-move.ts`).

Still open: no invulnerable start, so a ranged hero that presses Run in the opening can still take a hit while it turns. Consider a few ticks of invulnerability at the start of a Run Away (SF back-dash style). Design call first; a sim change needs an Opus plan, a SIM_VERSION bump and a stated golden re-record reason.

## Finding (idea-b64, read-only check, 2026-11-27)

Verdict: **needs Opus plan.** Not a bug: a design addition. Nothing in the code is broken, and the premise "takes a hit while it turns" is not modelled.

- The run has no turn or start-up delay. `startRun` (`arcade/run.ts`) sets `runUntil` and returns; `runDirection` (`arcade/run-move.ts`) picks the step the same tick; `movement.ts` steps at walk speed (`RUN_AWAY_SPEED_PM` = 1000, so a Run Away is exactly a walk away). A ranged hero is exactly as hittable during its first run tick as it is walking away.
- `isInvulnerable` (`arcade/stun.ts`) covers `invulnUntil`, the outside-fight phases and dash ticks 2..7 only. A run grants none of these. The dash is the only existing invulnerable movement.
- `RUN_EDGE_PX` (8 px, `data/arcade.ts`) and the wall-stop in `run-move.ts` are shipped, so the QA r110 #3 corner trap is fixed. The open part is only the invulnerable start.
- Existing tests (`arcade/run.test.ts`, `arcade-run.test.ts`) cover start, direction and cancel rules, and nothing asserts invulnerability on a run. No test is failing.

Recommended plan (for the Opus planner, not built):
- Design call first: how many ticks (SF back-dash style, e.g. 4-6 ticks of `invulnUntil` on `startRun`), whether it applies to Run Towards too (probably not), and whether a melee-hero run is intended to stay exposed.
- Files: `src/core/data/arcade.ts` (new `RUN_INVULN_TICKS` constant), `src/core/sim/systems/arcade/run.ts` (set `ArcadeE.invulnUntil` on a start, using max with any existing value), `src/core/version.ts` (SIM_VERSION bump, next after the current one), `docs/FUN-DESIGN` run section and the Help text if the player-facing copy changes.
- Tests: a test that fails without it (a projectile through a ranged hero's first run ticks, and a melee hit that does not land); a test that a Run Towards does not get it; `arcade-run.test.ts` AI cases still pass.
- Sim/golden impact: changes hashed Arcade state on any replay with a Run press (golden re-record, stated reason in the commit); AI run decisions shift, so `pnpm balance:compare` is required before `balance:record`. Classic is untouched (`isArcade` guard). Risk row: src/core, goldens, balance.
- Size: Medium-to-large by the tier rules (src/core and goldens), so Opus plans at max effort, then Sonnet builds.

## Done (SIM_VERSION 125)

`RUN_INVULN_TICKS` 6 in `src/core/data/arcade.ts`; `startRun` sets `invulnUntil` to max(current, now + 6) on a Run Away only. Run Towards unchanged. Arcade 1v1 balance:compare max move rokcore +3.2 pp.
