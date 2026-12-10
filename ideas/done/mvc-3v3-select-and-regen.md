---
status: done
added: 2026-11-12
sim: yes (bench regen rule, SIM_VERSION bump; goldens/balance) | size: medium | blocked-by: none (3v3 shipped); select screen is src/ui
priority: medium
---

# Bench regen and team select

Source of the idea: Marvel vs Capcom 2. 3v3 teams exist (WP-arcade-3v3); MvC2 benched heroes slowly regain health. Check the current bench regen rule and tune; add a team-select screen showing assist type per hero.

## Closeout

Closed 2026-12-10 (mvc-3v3-closeout). Evidence on main:

- Bench regen: `REST_HEAL_EVERY = 10` and `REST_HEAL_PM = 3` in `src/core/data/arcade.ts` (:347-348; benched characters heal up to the rest cap, retuned from 10 pm to 3 pm in SIM_VERSION 22), applied in `src/core/sim/systems/rest.ts`; pinned by `src/core/sim/systems/arcade/tag.test.ts` (constants `[10, 3]` and "heals a benched character REST_HEAL_PM of max HP every REST_HEAL_EVERY game ticks, up to its red life").
- 3v3 team select: `src/ui/screens/arcade-versus.ts` `heroSelects` has the six hero selects (player, partner, partner2, enemy, enemyPartner, enemyPartner2); `tour-select.dom.test.ts` pins the 3 + 3 pips on the World Tour stage strip.
- Only open part, assist type per hero on the team select, depends on assists and moved to a Remaining line in `ideas/brainstorm/mvc-assists-and-tag.md`.
