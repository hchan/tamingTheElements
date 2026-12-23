---
status: done
added: 2026-12-17
size: S
priority: medium
sim: yes
class: feature
---

# Assist cooldown read from sim state (slice of mvc-assists-and-tag)

Dark slice of the mvc-assists-and-tag epic: `assistCallAllowed` reads its cooldown from `SimState.assist` (`AssistT.readyAt`) by default.

## Outcome

Added pure `assistReadyAt`/`assistCooldownLeft` in src/core/sim/systems/arcade/assist.ts with tests in src/core/sim/systems/arcade/assist.test.ts.
No hash, golden or SIM_VERSION change. PC check:builder green (job raw-20261221-102820-unit-c28d8f). The epic stays open for go-live and balance.
