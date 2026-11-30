---
status: done
added: 2026-11-28
sim: no | size: S | blocked-by: none
---

# Mirror the Classic/tag `mainBar` for team 1?

Follow-up of street-fighter-hud-p2-bar-mirror: the slim HUD bar for team 1 now fills from its outer right edge (`BarGeometry.mirror`, `barFill`). The `mainBar` (Classic/tag layout) and bench chips for team 1 stay left-anchored.

## Decision (2026-11-28): do not mirror; pin the current behaviour

Reasons, from reading `src/game/hud/bars.ts`, `src/game/scenes/Hud.ts` (line ~169) and docs/PARITY.md:

- PARITY U10 ("HUD health/rest bars ... geometry", status `matches`) is pinned by `hud.test.ts#matches legacy topHUD at 1280`, and legacy `topHUD` fills every bar from `minX` on both sides. Mirroring `mainBar` for team 1 turns U10 into an intentional divergence and needs a new PARITY row plus an owner call; the slim HUD is a new layout and was free to diverge.
- The only caller is `Hud.ts` (`mainBar(x)` with an x offset, no team), a shared file we may not edit. A mirrored `mainBar(x, team)` would have no effect until Hud.ts passes the team, so a bars.ts-only change would be dead code.
- `benchBar` takes `maxX` from `mainBar` and its rows stay left-anchored; mirroring only the main bar would leave the bench rows draining the opposite way to the bar above them. Mirroring both also needs the bench chips (portrait view, shared Hud code) changed.
- `arcadeAvatar` and `viewport.test.ts` read only `minX/maxX`, which a `mirror` flag would not change, so they are safe either way.

## If the owner wants it later

Files: `src/game/hud/bars.ts` (`mainBar(xOffset, team?)` sets `mirror: team === 1`, `benchBar` likewise), `src/game/scenes/Hud.ts` (pass the team; one agent on that shared file), tests in `bars-pure.test.ts`, a PARITY U10 note. Accept: fill rect test for team 0 and 1 on mainBar and benchBar, real-game screenshot of a Classic fight.

Pinning test added: `bars-pure.test.ts` "Classic mainBar and benchBar stay left-anchored for both teams".
