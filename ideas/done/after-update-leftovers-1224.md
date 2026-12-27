---
status: done
added: 2026-12-24
priority: low
---

# After an update: smaller gaps left after the truth check

Found by [after-update-truth-check-1224](../done/after-update-truth-check-1224.md), read from code only (no test), in rough
order of harm. None needs `src/core`.

1. A tab already waiting in the queue, or hosting an open game, when a deploy lands is not checked again: the Online screen
   looks at `sim-version.json` when it opens, on Find, on Play again and when the open games are asked for. A slow repeat
   check while waiting would close it. Tabs loaded from builds older than the check never look.
2. Training "Ghost" offers saved replays from older versions. It replays the recorded button presses, so the ghost can act
   differently from the match it came from and nothing says so.
3. The recent-replays list shows replays from older versions like any other; the refusal only appears after a click.

## Outcome

Closed 2026-12-27 (WP saves-update-sound-leftovers-1227). All three fixed. Tabs from builds older than the check still never look;
nothing can change code they already loaded.

- 1: a queued or hosting tab asks again every 5 minutes, using the same `sim-version.json`
  (`src/game/app/online-quick-stale-build.dom.test.ts`).
- 2: the Training Ghost picker marks a replay "older version" or "newer version" (`src/game/app/training-ghost-pick.test.ts`).
  It is still offered.
- 3: the recent-replays list carries the same mark before the click (`src/game/app/replay-viewer-recent.dom.test.ts`).
