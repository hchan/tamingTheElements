---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# A full disk no longer loses the newest replay, and a fight with Cheats on offers no replay

## Goal

Two faults in saved replays. With browser storage full, the store added before it dropped the oldest, so the new replay was
lost although dropping one would have made room. With Cheats on, a fight offered Watch replay, which the viewer refuses, and
the replay took one of the five places.

## Files

- `src/game/platform/storage/replay-store.ts`
- `src/game/app/arcade-setup.ts`
- `src/game/app/flow-screens.ts`
- `src/game/app/replay-viewer.ts`
- `docs/TESTER-MODE.md`
- `tests/e2e/tester-mode.spec.ts`

## Outcome

The store drops the oldest and then adds, in one transaction, dropping one more while storage is full. A failed attempt rolls
back, so a replay that cannot be saved at all costs no old one. Test: `src/game/platform/storage/replay-store.test.ts`.

With Cheats on nothing is recorded, so the results offer neither Watch replay nor Download replay. One kept by an earlier
build is left out of the recent list; it still holds its place until newer fights push it out. Tests:
`src/game/app/arcade-replay-kept.test.ts`, `src/game/app/flow-battle.dom.test.ts`,
`src/game/app/replay-viewer-recent.dom.test.ts`.

The full disk is simulated on a fake IndexedDB; no real browser quota was filled.
