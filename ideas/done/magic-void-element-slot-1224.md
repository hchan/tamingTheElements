---
status: done
priority: low
added: 2026-12-24
sim: no
size: S
---

# magic-void-element-slot-1224

Goal: with magic on a void hero has an Element slot for Remove. `elementalSlot` in src/core/sim/view.ts returns none
(void's elemental cooldown is 0), so there is no box and a press says "No element ability for this hero" although the
sim casts Remove. Latent while void heroes are not pickable.

Files: src/core/sim/view.ts, src/game/hud/swap-notice.ts

Test: a void hero with magic on has the slot and no "No element ability" line; magic off unchanged

Acceptance: hashes unchanged

## Outcome

The switch stays off; with magic off nothing shown changes except the heal line below. No sim state, rules, goldens or
SIM_VERSION changed (`classic-hash-pins`, `arcade-magic-golden` pass).

1. Void slot: `elementalSlot` returns Remove (kind 5, lock from the spell data) with magic on, so the wrong line is gone.
   The box has its tip and the void colour; the Trap box stays plain. Tests: `src/core/sim/view-magic-locks.test.ts`,
   `src/game/hud/swap-notice.test.ts`, `src/game/hud/action-bar-slots.test.ts`, `src/game/platform/ability-text.test.ts`.
2. A locked Cleanse press was silent when the orbs were there; it now says "Cleanse ready in N s". Tests:
   `src/game/hud/swap-notice.test.ts`, `src/game/scenes/swap-feedback.dom.test.ts`.
3. "Healed." repeated because a water patch or mend heals about once a second, the repeat window re-read it every 6 s,
   and several could wait in the queue. A steady heal now reads once, again after 6 s with no heal. Test:
   `src/game/a11y/announcer-limits.test.ts`.

Left as is (not checked in a browser; void heroes are not pickable):

- A Remove press with no foe trap in reach says nothing, and a Remove cast has no announcer line of its own.
- The heal line names no side, so the quiet window is shared: a foe's steady heal can keep your own "Healed." unread.
  A side-aware line belongs in `src/game/fx/heal-fx.ts`.
