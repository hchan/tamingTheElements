---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: visual
---

# Pictures of the wall-bounce dust and the online stun break

Take real-game pictures (1280x720) of two fixes nobody has seen on screen, and judge them:

- Wall-bounce dust: a hero knocked into the left wall and one into the right wall show the puff on the edge touching the
  wall; a lunge in mid arena shows none.
- Online stun break: the remote hero breaks a stun with Run and BREAK FREE plus the run trail show on both screens, with a
  forced input delay so that one side has to correct.

A temporary spec takes the pictures and is removed afterwards. No `src/core` change.

## Outcome

Three PC runs of a temporary spec (long gate: visual, two browsers; removed). 1280x720 pictures:

- docs/qa/wall-dust-left-1229.png and docs/qa/wall-dust-right-1229.png: the dust is on the side that touches the wall, in
  front of the hero. It was not perceptible in the first two runs (the soft `puff` atlas cell), so it was changed to a cloud
  of solid motes with grit chips (src/game/fx/cc-view-painters.ts, tests in cc-wall-puff.test.ts). Now visible, but subtle:
  the pale dust is close to the colour of the stone hero, the pieces above him read as soft round discs and the grit is
  hard to make out.
- A mid-arena lunge drew no puff (run 1, pictures and view state).
- docs/qa/online-stun-break-corrected-1229.png: the side whose relay frames were held shows BREAK FREE, the break shards and
  the run trail behind the remote hero after one rollback of 6 ticks. The trail is faint there: the red foe marker washes it
  out.
- docs/qa/online-stun-break-own-1229.png: the runner's own screen shows BREAK FREE and a clear trail. No desync.
