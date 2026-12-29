---
status: done
added: 2026-12-29
priority: medium
sim: no
class: qa
---

# What a returning player sees after the version 192 update

SIM_VERSION goes from 191 to 192 (fight rules and team-fight hero life). Check what a browser holding data written by the 191 build shows.

## Outcome

No fault found. Read against the unmerged 192 branch `sim192-final-1229` (no change to the hero maximum life the Board save checks, to the save schema or to the Tour model).

- World Tour run, Bonus Stage medals, saved Board game, settings, heroes, chapter, Ladder and Tour clears are kept: `src/game/app/returning-player-version.dom.test.ts`.
- Old replays (Recent list, file, pasted text, link) are marked or refused in plain words: `src/game/app/replay-viewer-after-update.dom.test.ts`, `src/game/app/replay-viewer.dom.test.ts`, `src/game/app/replay-viewer-truth.dom.test.ts`; the Practice ghost row says "older version": `src/game/app/training-ghost-pick.test.ts`.
- A stale tab is told to reload: `src/game/app/online-quick-stale-build.dom.test.ts`; a match of another version starts no game: `src/game/app/online-quick-screen.dom.test.ts`; the relay pairs equal versions only: `src/core/relay/core-pairing.test.ts`.

Not seen in a browser.
