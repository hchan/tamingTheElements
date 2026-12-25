---
status: idea
added: 2026-12-24
priority: low
class: bug
size: S
sim: no
---

# Sound leftovers from the sound truth check

Found by `ideas/done/sound-truth-check-1224.md` and `ideas/done/online-sounds-and-headroom-1224.md`. Nobody has
listened by ear.

1. **The limiter has been measured once and never heard.** In Chromium two casts at once (peak 2.14) came out at 0.77.
   Settings in `src/game/audio/limiter.ts` (threshold -3 dB, ratio 20, attack 2 ms, release 100 ms) are estimates. The battle context and the
   page context (element hits, casts, match-end tail) each have their own limiter, so their sum is still not limited.
2. **Online, a corrected tick can still sound twice.** Round, FIGHT!, KO, round-end and match-end synth stingers are
   played once (`MovedStingers`), but a hit, block or dash that a rollback moves to another tick has a new event id and
   can repeat, as its sample and spark already can. That includes the `victory` or `death` sample of a moved match end.
   A cue already heard for an event the correction removes cannot be taken back.
3. **Unused files, nothing deleted:** `board_room_applause`, `candy_dish_lid`, `cirmsonFire` (copy of `crimsonFire`),
   `door_knock_3x`, `fade`, `fadeIn`.
4. **Online, two rare corrections (from review).** If a correction flips the winner and moves the round end, the
   corrected stinger is dropped, so the "you win" sound can stand for a loss (`arcade-cues.ts`). A cast that a rollback
   removes leaves its reload chime armed, so a "ready" can sound for nothing (`arcade-audio.ts`).
