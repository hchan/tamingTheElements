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

1. A Ctrl or Command shortcut still sends its game key for one tick. `reduceKey` no longer holds it, but
   `KeyboardAgent.handle` (src/game/input/keyboard-agent.ts) latches every keydown. Change its tap line to
   `if (input.type === 'down' && r.state.held.has(input.code) && !input.repeat) this.tapped.add(input.code);`
   and test that `handle` then `observe` after `down KeyS` with `ctrlKey` sends no Down.
2. Floor lighting after a restored graphics context: src/game/fx/floor-light.ts draws two DynamicTextures once,
   and their contents do not survive. In `mountFloorLight`, listen on `scene.renderer` for `restorewebgl` and set
   `kind = 0` (the next `update` rebuilds the sheet); remove the listener in `destroy`.
3. A window that loses focus but stays visible (second monitor) lets an offline fight run on. Keys are released
   and a hidden tab already holds the sim. Opening the pause dialog on blur would close the gap.
4. Bonus Stage has no pause: its 20 s timer (bonus-stage-view.ts) runs while the window is unfocused.
5. A context menu opened outside the canvas may swallow the keyup of a held key, leaving it held until the next
   press or focus change.
6. F in Training now enlarges the whole page, not the arena alone.
