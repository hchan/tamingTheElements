---
status: done
priority: low
added: 2026-12-23
---

# Slice S8 of action-bar-rethink-hero-kits: test that every live slot-3 hero's scripted AI plants its own trap kind

## Problem

Nothing pins that each live slot-3 hero (curomo, ishimi, morblass, cyclonius, fiara, lavax, sindarosa, pax) actually plants its own TrapKind in a scripted Arcade match with the default flags.

## Proposed fix

New test only: one 3000 tick scripted match per hero (AI_NORMAL, ZONER, seed 1), count `trapPlaced` events of team 0 with the hero's kind; dark and not-started heroes are `it.skip` rows with the reason.

## Test

src/core/agents/scripted-ai/arcade-kit-usage.test.ts

## Outcome

Built src/core/agents/scripted-ai/arcade-kit-usage.test.ts: all 8 live rows plant their own kind at least once (ishimi needs a melee foe, pax, because its rule needs the foe within 112 px); 4 dark rows are it.skip. Finding: generic trap rules in arcade.ts also plant the hero kind, so only ARCADE_AI_URCHIN_ON off fails a row (morblass); slime, tusks and flutter knobs off leave their rows green.
