---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---

# Turning off damage numbers hides every damage number

## Goal

With Settings "Show damage numbers" off, a fight draws no damage number at all: not the HUD numbers, not the big white hit pops and not
the gold Super number. Flash, rings, sparks, hit-stop, sounds, the combo counter and the call-out words stay.

Today only the HUD numbers read the setting; the pops and the gold number (the shock layer) still show.

## Files

- `src/game/fx/shock-numbers.ts`
- `src/game/fx/shock-view.ts`
- `src/game/fx/shock-view-damage-setting.test.ts`

## Progress

- Fix and unit test in; pictures taken on the PC; temporary spec removed.

## Outcome

The white hit pops and the gold Super number now read the setting once, when the fight's effects are made (`createNumberPool` in
`src/game/fx/shock-numbers.ts`). With it off neither is created and no rect is published under `POP_RECTS_KEY`. The Super screen pulse
now attaches its own update listener (`src/game/fx/shock-view.ts`), so it still fades out when no number starts. The pause menu has no
such setting, so it cannot change mid-fight from there. The test `src/game/fx/shock-view-damage-setting.test.ts` fails without each
half of the fix.

Other floating numerals:

- HUD damage numbers (scaled, counter, reduced-motion and spin-pulse hits): already hidden by the setting.
- Heal numbers (bench support markers, the Classic `+N/s` regen line): heals, left as they are.
- Combo counter (`N HITS`, `N DMG`): left as it is, part of the combo counter.

Real-game pictures (PC, 1280x720, one fresh page each; local, not committed), in
`.scratch/remote-e2e/20261227-235111-short-df1f05/fetch/.scratch/shots/dns/`: `super-off.png` (no gold number), `super-on.png` (gold
120), `plain-off.png` (no white pop, ring and CHARGE! still there), `plain-on.png` (white 12).

Not covered: replay viewer, training and online were not run in a browser (they draw through the same Arena scene).
