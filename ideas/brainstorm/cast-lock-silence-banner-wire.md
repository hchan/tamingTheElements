---
status: idea
added: 2026-12-12
priority: medium
---

# Show a SILENCED banner on the action bar (wire cast-lock)

`castLockOf` (src/game/hud/cast-lock.ts) is built but unwired; silence is live (core cc.ts applies `CcKind.silenced` when Kindled is spent).

- **Files:** src/game/hud/action-bar-view.ts, src/game/hud/action-bar-view.test.ts, tests/repo/no-orphan-game-modules.test.ts
- **Goal:** in `update()` find the active fighter (`view.arcade().active(team)`), find `StatusId.silenced` via `view.forEachStatus`, call `castLockOf(expireTick - view.tick, expireTick - startTick)`; with no stun line, `drawStun` shows its label (e.g. `SILENCED 0.6s`) in the same banner; a stun line keeps priority. Remove the cast-lock entry from ALLOWED in the orphan guard.
- **Test:** fake view with a silenced status shows `SILENCED <n>s`; none shows no banner; stun plus silence shows the stun line; orphan guard passes.
- **Acceptance:** a text word (not colour alone) shows when silenced; cast-lock.ts has a production importer; gate:fast green; no src/core or goldens.
