---
status: done
added: 2026-12-28
priority: medium
size: S
sim: no
class: bug
---

# Every gamepad button press seen by a frame now counts, and two quick presses are two presses

## Goal

Every press a player makes in a fight reaches the sim, with keyboard or gamepad, at 30, 60 and 144 frames a second and
across a 100 ms frame.

## Files

- `src/game/input/press-queue.ts`
- `src/game/input/keyboard-agent.ts`
- `src/game/input/every-press.test.ts`
- `ideas/done/every-press-counts-1228.md`

## Outcome

Two losses were real. A gamepad button other than a swap (attack, Guard, Dash, the d-pad and so on) that a frame saw but
that was let go before the next tick was dropped, which is common on fast screens where most frames run no tick. A key or
button let go and pressed again between two ticks (usual in a slow frame) was read as one long hold, so a double-tap
dash, a parry or a repeat attack went missing. Presses are now owed to the sim until a tick carries them, and a bit the
sim still sees down is shown up for one tick first. A second key for an action already held is still no new press.

Test `src/game/input/every-press.test.ts` drives the real agent and the real fixed-step driver with fake keys, pads and
clock; ten of its cases fail on the old code.

Left as they are: the left stick is not kept between polls (a stick wobbling on its threshold would press twice), a
press shorter than the gap between two polls cannot be seen by any browser, and at most two presses of one button are
kept between two ticks. Not proven with a real gamepad or in a real browser.
