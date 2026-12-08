---
status: done
added: 2026-11-11
---

Status: player-facing side done (five-entry menu; router-titles test bans classic/arcade/ruleset/capture words). Remains: deleting Classic sim code and goldens plus the SIM_VERSION bump, which needs explicit owner sign-off (Classic hashing still lives in src/core/version.ts and flags.ts).

# One game, five-entry menu

Menu: Play, Versus, Online, Settings, Help. No player-visible Classic, Arcade, ruleset or Capture. Classic's good parts (team, XP, recruit, objectives) rebuilt on Arcade rules outside the sim. Deleting Classic sim code, goldens and bumping `SIM_VERSION` needs explicit owner sign-off and is done last.

Status: five-entry menu live; remaining: deleting Classic sim code, goldens and SIM_VERSION bump, needs owner sign-off. (triaged 2026-11-27)

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

## Findings (2026-11-28, checked on main 078ddd9c5)

Shipped: `src/ui/screens/main-menu.ts` lines 42-46 list exactly World Tour, Versus, Online, Settings, Help (the idea's "Play" entry became "World Tour"). `src/ui/router-titles.test.ts` bans classic/arcade/ruleset/capture in every route title. A grep of string literals in `src/ui` and `src/game` found no player-visible Classic, Arcade, ruleset or Capture text (internal route and file names such as `arcade` and `arcade-versus` remain, not shown).

Remaining slices:
1. Delete Classic sim code, Classic goldens and bump `SIM_VERSION` (`src/core/version.ts`, `flags.ts`). Sim-changing, needs explicit owner sign-off; not an agent slice.
2. Optional S slice: a repo test that scans menu, settings and help screen string literals for the banned words (today only route titles are pinned).

Progress (2026-11-28, ideas hygiene): a70941fea only merged findings. Remains: delete Classic sim code (owner sign-off), optional banned-word string test.
