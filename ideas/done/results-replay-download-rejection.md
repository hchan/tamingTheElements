---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Results Download replay: handle a rejected lazy import

## Problem

`replayButtons` (src/game/app/results-replay.ts) does `void downloadReplay(replay)`. downloadReplay awaits `import('@core/lazy-index')`, so a failed chunk is an unhandled rejection and the click silently does nothing.

## Proposed fix

Catch the rejection in the click handler and show 'Download failed' on the button, without touching download.ts.

## Test

src/game/app/results-replay.dom.test.ts: downloadReplay rejects, click, flush, no unhandled rejection, button text is the failed state.
