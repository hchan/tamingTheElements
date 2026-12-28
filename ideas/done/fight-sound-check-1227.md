---
status: done
class: bug
added: 2026-12-27
priority: medium
size: small
sim: no
---

# Ice Shock now plays at the level of the other casts, and the rest of the sound behaved in headless Chromium

## Goal

Measure the audio output in headless Chromium through menu, fight, results, rematch and back. Check that music starts and stops cleanly, that each moment sounds once, that the mix does not clip and that mute and volume act at once and persist. Fix faults a player would notice, each with a failing test.

## Files

- `src/game/audio/audio-manager.ts`
- `src/game/audio/audio-manager.test.ts`
- `ideas/done/fight-sound-check-1227.md`

## Outcome

One fault fixed. The Ice Shock file (1 s cooldown) was about 10 dB hotter than the other ice and rock casts and drove the limiter. It now plays through a 0.4 trim. The test in `src/game/audio/audio-manager.test.ts` fails without the fix and passes with it.

Measured on the PC in headless Chromium (temporary spec, since removed), peaks on a 0 to 1 scale

- Before a gesture there is no audio context. After a key the context runs and is silent until a sound plays. The game has no menu music.
- A fight has one battle context at a time (music peak 0.22 to 0.24). Results, rematch and the way back to the menu left no track running and never two at once.
- KO, round-end motif, match cue, victory sample, hits, casts, super and round start each sounded once at their moment (a hit layers a cue, a sample and a thump by design).
- A busy fight peaked at 0.84 (battle context) and 0.82 (page context) with no full-scale samples.
- Volume 0 silenced menu and fight and held after a reload. Ctrl-M muted mid-fight at once, unmuting brought the sound back, and the mute held after a reload. A hidden tab (simulated) was silent and resumed without a burst.
- Offline loudness (loudest 100 ms RMS) before the fix, Ice Shock 0.66, next loudest cast 0.35.
- In the real game after the fix, one Ice Shock cast started one 0.67 s file and peaked at 0.43 on its context.

Left alone as judgement calls, not faults: the dash whoosh, stealHealth and freezing are quiet; the `stick` file decodes above full scale and the limiter catches it.

Unproven

- The day and night phase chime is not on main, so it was not heard.
- The two audio contexts have separate limiters and their summed output was not measured, nor were real speakers, real tab hiding or other browsers.
