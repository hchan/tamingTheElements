---
status: done
added: 2026-12-13
priority: low
---

# Game rejections: replay write and arena pan chunk

The end-of-match `replays.add` failure (IndexedDB) was swallowed silently, and the lazy `arena-pan` chunk import had no rejection handler.
Both now log a `console.warn`; the arena runs without pan when the chunk fails (`src/game/scenes/arena-pan-load.ts`). Tests:
`flow-battle.dom.test.ts` and `arena-pan-load.test.ts`.
