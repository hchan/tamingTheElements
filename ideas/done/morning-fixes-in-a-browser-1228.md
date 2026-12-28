---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# A double-click or mashing no longer skips a screen, and this morning's other fixes hold in a real browser

## Goal

Several fixes merged this morning were proven only in fake-DOM unit tests. Drive them in the real game with real keys and mouse and fix what turns out wrong: the two-player pause menu, the World Tour Bonus Stage pause, held keys and fast double presses on result screens and menus, the damage numbers on the result card, a clean round 2, and one "Learn this hero" drill.

## Files

- `src/ui/double-click.ts`
- `src/ui/double-click.dom.test.ts`
- `src/ui/router.ts`
- `src/game/app/tour-bonus.ts`
- `src/game/app/tour-bonus-settle.dom.test.ts`

## Outcome

Driven on 2026-12-28 in headless Chromium on the PC with a temporary spec (long gate, removed afterwards).

Two faults found and fixed, each with a test that failed before the fix:

- The second half of a double-click pressed whatever had appeared under the pointer: "Change fighters" on the results also
  changed Player 1's hero, and a double-click on the last Bonus Stage target skipped the result card
  (`src/ui/double-click.dom.test.ts`).
- Mashing Enter or Space through the Bonus Stage pressed Continue on its result card. The card now waits for half a second
  of rest (`src/game/app/tour-bonus-settle.dom.test.ts`).

Seen right:

- Pause menu: one Give up button per player, each gives the win to the other side; Escape resumes; focus survives a click on
  the backdrop and a window refocus.
- Bonus Stage: Escape, Shift P and losing focus pause it, time and score do not move, resume and leave work.
- Damage dealt on the card matched the health the other side lost, for a knockout (69 and 102) and for time over.
- Round 2 started with no status effects, traps or damage-number labels. Frozen effects in manual stepping are a test-mode
  hold; they are gone once effects are allowed to age.
- The Lavax drill from "Learn this hero" finished with real keys.

Left alone:

- A new (not held) Enter on the fight results presses the focused "Rematch", as designed.
- A gamepad button mashed through the Bonus Stage can still press Continue (not tried; the pad clicks without a key event).
- The drill's last step is slow: filling the Super bar took about four and a half minutes of steady attacking under the
  software renderer (measured with a script, not on real hardware).
