---
status: done
priority: high
added: 2026-12-10
---

# Arcade audio tests: floating `audio.unlock()` promise (lint red)

The night of 2026-12-10 was NOT PUSHED because `gate:commit` failed lint: `@typescript-eslint/no-floating-promises` at `src/game/audio/arcade-audio-cues.test.ts:41` and `src/game/audio/arcade-audio-testkit.ts:82` (`audio.unlock()` returns a promise). Fixed with `void audio.unlock()` in both places. Main still had the same two errors when diagnosed (eslint run on main, 2 problems).

Remaining: none.
