---
status: done
added: 2026-12-24
priority: low
---

# Long sessions: smaller things left after the truth check

Found by [long-session-truth-check-1224](../done/long-session-truth-check-1224.md). Read from code only, none measured in a browser.

1. No real-browser measurement of heap, listeners or DOM nodes across many rematches was made; do that before assuming a destroyed
   battle is fully freed.
2. `WebGLRenderer.destroy` in Phaser never calls `loseContext`, so a finished battle's WebGL context waits for garbage collection.
   Past the browser's context limit the oldest is dropped with a console warning.
3. Phaser adds one `document` `visibilitychange` listener per game and does not remove it (small; holds an emptied emitter).
4. The local two-player key hint (`app/arcade-keys-hint.ts`) keeps its round-over listener after a mid-round quit, until the next
   round ends anywhere.
5. The Daily Challenge record (`platform/daily-challenge-record.ts`) adds one small entry per day played and has no cap.

## Outcome

Closed 2026-12-27 (WP saves-update-sound-leftovers-1227).

- 4 fixed: leaving a two-player battle mid-round removes the key hint's listener
  (`src/game/app/arcade-versus-hint-mount.dom.test.ts`).
- 1 declined: a measurement, not a known defect. Measure when a long session is reported slow.
- 2 and 3 declined: inside Phaser, both small, and the browser reclaims the WebGL context itself.
- 5 declined: one small entry per day played stays far below the storage limit for years.
