---
status: done
added: 2026-12-29
priority: low
class: bug
size: S
sim: no
---
# The match-end sound stops on mute and when the window loses focus

## Goal

Check that volume and mute reach every sound at once and after a reload, and that sound stops with a hidden tab. Found on reading:
the victory or defeat sound (up to 8 s) plays on the page-long context, so a sound already playing went on after the tab was
left, and after Ctrl-M in a battle still on screen.

## Files

- `src/game/audio/sfx.ts`
- `src/game/audio/arena-audio.ts`
- `src/game/audio/sound-truth.test.ts`

## Outcome

Losing focus and muting now cut it; it does not resume. Test: `src/game/audio/sound-truth.test.ts` (both new cases failed
before the fix). Not checked in a browser or by ear.
