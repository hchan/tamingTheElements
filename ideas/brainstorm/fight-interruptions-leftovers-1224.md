---
status: idea
added: 2026-12-24
priority: low
class: bug
size: S
sim: no
---

# Fight interruptions: leftovers

From `fight-interruptions-truth-check-1224`. Found by reading code; none is proven in a browser.

1. Floor lighting after a restored graphics context: src/game/fx/floor-light.ts draws two DynamicTextures once,
   and their contents do not survive. In `mountFloorLight`, listen on `scene.renderer` for `restorewebgl` and set
   `kind = 0` (the next `update` rebuilds the sheet); remove the listener in `destroy`.
2. A window that loses focus but stays visible (second monitor) lets an offline fight run on. Keys are released
   and a hidden tab already holds the sim. Opening the pause dialog on blur would close the gap.
3. Bonus Stage has no pause: its 20 s timer (bonus-stage-view.ts) runs while the window is unfocused.
4. A context menu opened outside the canvas may swallow the keyup of a held key, leaving it held until the next
   press or focus change.
5. F in Training now enlarges the whole page, not the arena alone.
