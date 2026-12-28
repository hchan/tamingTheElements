---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
---

# Replays were checked again and no fault a player would notice was found

## Goal

Check watching again, sharing and opening, the viewer's controls and the replay ghosts for faults a player would notice.

## Files

- `ideas/done/replays-hold-up-1228.md`

## Outcome

No game code changed. Old, newer, damaged and unknown-content replays, leaving and reopening the viewer, and records
staying untouched were read in the code and are already covered by `src/game/app/replay-viewer-after-update.dom.test.ts`,
`src/game/app/replay-viewer-truth.dom.test.ts`, `src/game/app/replay-viewer-recent.dom.test.ts`,
`src/game/app/replay-viewer.dom.test.ts`, `src/game/app/replay-viewer.test.ts` and `src/game/scenes/arena-playback.test.ts`.

One suspect was tried and dropped: the match banner's scale-in is counted in ticks and stops on the last one, but the
result card hides that banner, so nothing is seen.

Left as they are (small, and by design or needing `src/core`): the viewer has no "watch again" control; the status line
says "OK: all hashes verified"; stage music keeps looping after a replay ends; a two-player fight is replayed with
Player 1's wording, because the replay header does not record two players. No browser run or screenshot was made.
