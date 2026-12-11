---
status: done
added: 2026-11-13
priority: medium
---

# Cleanse for every elemental

Owner request (2026-11-13): all elementals should have a cleanse, one per element, each with its own animation, a sound when it is activated, and a cooldown of 10 s.

- **Water:** drops a water icon; water animation when activated.
- **Fire:** burns the debuffs off.
- **Earth:** breaks out of a shell.
- **Air:** blows the debuffs off.
- Cooldown 10 s for all four. Sound on activation (all four, element flavoured).

Open: rename or replace water's elemental ability, still named Cleanse in `ELEMENTAL_NAMES` (`src/core/data/arcade-traps.ts`), which duplicates the common Cleanse (suggest Tidecall or another water self-buff). Sim-changing, so held by the sim hold.

Shipped (trimmed 2026-12-08, ideas-close-shipped-sweep-2): sim Cleanse for all heroes (SIM_VERSION 47, FUN-DESIGN 2.26, `Cmd.cleanse`, 10 s cooldown), Cleanse key, four element animations, element sound, action-bar box, Guide text, AI use.

Related: [snag-ability](../done/snag-ability.md), [audio-and-music](audio-and-music.md).
