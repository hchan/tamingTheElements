---
status: done
added: 2026-12-28
priority: low
size: small
sim: no
class: visual
---
# The first-fight tips card leaves both heroes visible in 1280x1024 and 1200x1000 windows at Smallest

## Goal

Check with real-game pictures, then fix if so: 1280x1024 and 1200x1000 at Smallest Display Size (a picture of 750 to
800px), where the one-player card keeps the heading on its own row. The gamepad wording of the card was not measured at any
size either.

## Files

- `src/ui/styles/main/10-help-first-run.css`
- `src/game/app/arcade-keys-hint-layout.dom.test.ts`
- `docs/qa/tips-card-tall-windows-1228-before-1200x1000-smallest.png`
- `docs/qa/tips-card-tall-windows-1228-after-1200x1000-smallest.png`
- `ideas/done/tips-card-large-windows-1228.md`
- `ideas/done/tips-card-tall-windows-small-size-1228.md`

## Outcome

One player's card now stands in the empty band under the arena in both windows at Smallest. Vertical px of each hero
covered, measured on the PC (the player's hero / the foe), with the same numbers for keyboard and gamepad wording:

| Window | Players | Before | After |
|---|---|---|---|
| 1280x1024 Smallest | one | 4.1 / 29.1 | 0 / 0 |
| 1200x1000 Smallest | one | 12.3 / 35.8 | 0 / 0 |
| 1280x1024, 1200x1000 Smallest | two | 0 / 0 | 0 / 0 |
| 1600x900 Largest, gamepad | one and two | 0 / 0 | 0 / 0 |

- No case touched an action bar slot, the HUD bars or texts, the day-phase line or the two-player key list.
- Under the picture the card is 80.6px tall (text stays 14px). With the longest wording (a Snag lead and two partners) it
  also covers no hero and is not cut off; on a gamepad at 1200x1000 it wraps to 97.4px and fits with under 1px spare.
- Two-player cards and the 1600x900 card did not change.

Pictures: `docs/qa/tips-card-tall-windows-1228-before-1200x1000-smallest.png` and
`docs/qa/tips-card-tall-windows-1228-after-1200x1000-smallest.png`. Test:
`src/game/app/arcade-keys-hint-layout.dom.test.ts`. The measuring spec was temporary and is removed. Its own check for
"under the action bar's top" assumed a card above the bar and so reported the moved card; the slot overlap was 0.

Still open: 1280x960 at Smallest (the same 800px picture, but the band is only 75px) still has the card over the heroes, by
4 to 29px. Not measured: viewports 1192 to 1219px wide and 954 to 999px tall, where the longest gamepad wording may have
its last line cut off.
