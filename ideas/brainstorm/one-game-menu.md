---
status: idea
added: 2026-11-11
---

Status: player-facing side done (five-entry menu; router-titles test bans classic/arcade/ruleset/capture words). Remains: deleting Classic sim code and goldens plus the SIM_VERSION bump, which needs explicit owner sign-off (Classic hashing still lives in src/core/version.ts and flags.ts).

# One game, five-entry menu

Menu: Play, Versus, Online, Settings, Help. No player-visible Classic, Arcade, ruleset or Capture. Classic's good parts (team, XP, recruit, objectives) rebuilt on Arcade rules outside the sim. Deleting Classic sim code, goldens and bumping `SIM_VERSION` needs explicit owner sign-off and is done last.

Status: five-entry menu live; remaining: deleting Classic sim code, goldens and SIM_VERSION bump, needs owner sign-off. (triaged 2026-11-27)

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27
