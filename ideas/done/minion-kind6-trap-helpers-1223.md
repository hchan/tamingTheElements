---
status: done
added: 2026-12-23
sim: dark
size: S
priority: medium
---

# Minion kind 6 in trapToDouse and trapKindOf

Goal: the OPEN list of [archon-adept-minion-foundation](../brainstorm/archon-adept-minion-foundation.md) names `trapToDouse` and `trapKindOf` as still ignoring `TrapKind.minion` (6).
Finding: both already treat kind 6 correctly (a minion is a live body, not a douse target per `docs/design/action-bar-kits.md` section 3; `trapKindOf` answers only the element kind, castTrap sets kind 6 from the minion row). Pinned with unit tests, no source change, goldens untouched.
Tests: `src/core/agents/scripted-ai/arcade-trap.test.ts`, `src/core/sim/systems/arcade/trap-moth.test.ts`.

## Outcome

Pinned by `src/core/agents/scripted-ai/arcade-trap.test.ts` (trapToDouse, kind 6) and `src/core/sim/systems/arcade/trap-moth.test.ts` (trapKindOf never kind 6); no source change.
