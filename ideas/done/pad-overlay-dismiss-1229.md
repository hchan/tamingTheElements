---
status: done
added: 2026-12-29
sim: no
size: S
blocked-by: none
priority: medium
class: bug
---

# pad-overlay-dismiss-1229

Find cards, overlays and notices that a key or a click answers but a gamepad cannot.

## Outcome

One fault found: with "The graphics stopped." over a fight, a gamepad could not reach "Reload page" or "Back to menu".
The notice is now marked `data-pad-cover` (`boot/game-guard.ts`) and `ui/pad-nav.ts` works it before anything else,
after the usual half-second settle so a mashed attack button does not press it.
Test: `src/game/boot/graphics-notice-pad.dom.test.ts` (3 of its 4 cases failed before the fix).
Not checked: a real browser or real gamepad, a real context loss, an online match or the World Tour board under the
notice (both may still read the pad), the Dismiss button of a notice banner during a fight (not blocking).
