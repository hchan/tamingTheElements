---
status: idea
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
