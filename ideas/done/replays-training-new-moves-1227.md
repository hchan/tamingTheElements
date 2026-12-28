---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---

# Training records the Tab run key and names a Cleanse as the last move, and replays of full fights verify

## Goal

Check that saved replays of full fights with today's moves play back the same, and that Training reports and records
the moves a player has now. Fix what a player would notice.

## Files

- `src/game/app/training.ts`
- `src/game/app/training-frame-data.ts`
- `src/game/app/training-moves-1227.dom.test.ts`

## Outcome

Two faults fixed, both covered by `src/game/app/training-moves-1227.dom.test.ts`:

- Tab runs in the Training fight, but a recorded dummy clip left the Run out. It now records it.
- A Cleanse never showed as the last move in Training. It now does, with a 100 tick total that matches the real sim.

Replays, no fault found (SIM_VERSION 185):

- Headless, 56 whole matches (1v1, 2v2 with tags and assists, 3v3 with a handicap) driven by the computer player plus
  random inputs. Each saved and re-read replay reached the same winner and end tick with its hashes verified, and the
  share text round-tripped. A link round-tripped where the replay was short enough; most full fights are too long for a
  link and the viewer then copies the text.
- One browser run on the PC: a 2v2 file with assists verified in the viewer to its last tick, a short 1v1 opened from a
  share link verified, and a file marked one version older was refused with a message naming both versions.

Training, checked against the real sim for the hero Training uses (Sindarosa): primary, secondary, trap, dash, guard,
Run Away, Ember and Cleanse. The same browser run showed Tab running, and the recorded clip making the dummy run and
Cleanse in Playback.

Unproven or left alone:

- Super and weather frame data were not measured again (checked on 2026-12-24).
- The dummy clip records the keyboard only, not a gamepad or clicks on the action bar.
- The clip is timed by a clock, not by sim ticks. On the PC software renderer, which runs the fight well under full
  speed, a clip came out longer than the keys were held. Not seen or measured on real graphics hardware.
- After opening an older replay, the progress line still shows the result of the replay that was on screen before it.
