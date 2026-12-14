---
status: done
priority: high
sim: no
added: 2026-12-14
---

# Test: resolver flip is right for every hero, action and direction

files: src/game/assets/facing-resolver-all.test.ts (new; uses sheet-frames.ts, sheets.generated.json). Goal: for all 24 heroes, every action and the 6 non-vertical directions, the drawn sprite looks west exactly when the direction is 3..5 (looksWest(sprite, resolveFrame(...).flipX)). Acceptance: passes today; fails when NATIVE_FACING is flipped for one hero.
