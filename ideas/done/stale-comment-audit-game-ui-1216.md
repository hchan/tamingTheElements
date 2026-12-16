---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Stale comment audit, src/game and src/ui (1216)

Comment-only fixes; each claim cross-checked with `git grep`.

| file | old claim | evidence |
|---|---|---|
| src/game/fx/gem-burst.ts | "Not mounted until G1 lands" | gem-view.ts imports it |
| src/game/fx/gem-shapes.ts | "Not mounted until G1 lands" | gem-view.ts imports drawGem |
| src/game/fx/grave-tusks-paint.ts | "not yet hooked into paintTrap" | trap-paint.ts imports it |
| src/game/fx/stone-husk-paint.ts | "not yet hooked into paintTrap" | trap-paint.ts imports it |
| src/game/fx/terrain-view-consts.ts | "1280 today; WP 38d widens it" | ARCADE_ARENA_WIDTH is 1920 |
| src/ui/screens/arcade-versus-radio-name.dom.test.ts | path of menu-team-radio.spec.ts | spec deleted on main |

Not changed: cast-lock.ts "not yet on ArcadeView" (unclear), "legacy 14" in arcade-pick.ts (unverified).
