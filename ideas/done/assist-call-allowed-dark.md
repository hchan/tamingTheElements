---
status: done
added: 2026-12-10
priority: medium
---

# Assist call allowed (dark)

Slice of `mvc-assists-and-tag`. `assistCallAllowed(world, team, cooldownReadyAt, enabled = ASSIST_ENABLED)` and `assistRowFor(heroKey)` in `src/core/sim/systems/arcade/assist.ts`. Allowed when the flag is on, no super freeze (`isFrozen`), `now >= cooldownReadyAt`, the active hero is `isFree` and a living bench hero exists (`tagTargets`). The cooldown is an argument because no SimState field exists yet. Pure, nothing imports it, no SIM_VERSION bump, goldens unchanged. Tests: `assist.test.ts`.

Remaining (in `mvc-assists-and-tag`): cooldown state, input bit, the call itself, go-live.
