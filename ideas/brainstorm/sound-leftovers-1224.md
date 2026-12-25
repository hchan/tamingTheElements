---
status: brainstorm
added: 2026-12-24
priority: low
class: bug
size: S
sim: no
---

# Sound leftovers from the sound truth check

Found by `ideas/done/sound-truth-check-1224.md`, past its limit of five fixes or outside its files. Nobody has
listened by ear.

1. **Online matches have no synth cues.** `src/game/app/online-arena.ts` mounts touch, aim and pan only in
   `arcadeView`, so block, parry, dash, trap, crowd control, KO, round, FIGHT!, refused press and ready-again cues are
   silent online. Samples, ability casts and stage music do play. Decide whether online should mount
   `audio/arcade-audio.ts`.
2. **A music duck or KO cut in force at pause lasts the whole pause.** `updateDuck` and the KO cut only run when the
   sim hands events over (`src/game/audio/audio-manager.ts`, `arcade-audio.ts`).
3. **Loud moments can clip.** The battle has no limiter and every gain is 1. Offline at default volumes: `iceShock` +
   `damage` sums to 1.30, `whoosh` + `iceShock` + `damage` to 1.27, two identical casts to about 2.0, before synth cues
   and music. `iceShock` 1.023, `iceBlast` 1.010, `swap` 1.010 and `stick` 1.147 are over full scale in the file.
   Options: a limiter before the destination, or about 6 dB of headroom on battle sound. Either changes the mix, so
   judge it by ear and check peaks in a browser with `?ff=audio`.
4. **Unused files, nothing deleted:** `board_room_applause`, `candy_dish_lid`, `cirmsonFire` (copy of `crimsonFire`),
   `door_knock_3x`, `fade`, `fadeIn`.
