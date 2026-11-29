---
status: done
added: 2026-11-13
---

Status (2026-11-29): slim top bar, action bar, chip-drain and P2 bar fill mirroring (86ad343bf) shipped. Real-game headless shot (fire floor, 1280x720, headless-fixed-tick-shots mirror case, PC run 20261129-084109-short-518d6a) shows the crowd band reading through the light scrim with bench portraits hanging into it: acceptable, no scrim change needed. Remaining: only a Classic-ruleset HUD screenshot comparison (no Classic shot taken yet; the HUD code looks shared, so likely a check not a build).

# Street Fighter style HUD

In progress (worktree agent-a93c0396118ec7093). Slim 66 px top bar (large life bars, portrait, name, centred round timer, small super meter,
bench chips with portraits, compact tag pill, white chip-drain trail), crowd band scrimmed, one brightened grim action icon set
(tools/assets/hud-gen/actions.py, now with a cleanse tile), centred action bar with a key badge, stronger cooldown sweep.

Open: the arena crowd band is terrain-owned (only covered by a scrim); (bar fill mirroring done 2026-11-29); Classic HUD untouched.

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

Progress (2026-11-28, ideas hygiene): 6b1210365 shipped the slim HUD and action bar. Remains: terrain crowd band, bar fill mirroring, Classic HUD.

Progress (2026-11-29): crowd band scrim verified by screenshot (acceptable, closed). Bar mirroring done. Open: one Classic-ruleset HUD shot to confirm it matches the slim HUD.
