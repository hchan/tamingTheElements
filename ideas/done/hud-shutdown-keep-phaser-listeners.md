---
status: done
added: 2026-12-01
source: scout c4 refill8a
sim: no
size: S
---

# Hud shutdown must not drop other scene shutdown listeners

`src/game/scenes/Hud.ts` called `removeAllListeners('shutdown')` inside its own shutdown handler, which dropped other listeners (round-view, tag-view, Phaser plugin hooks). The handler is registered with `once`, so it already removes itself; the call is deleted. The duplicated nested DEV check in the same handler is also removed. Test: `src/game/scenes/hud-shutdown.dom.test.ts` (fails with the old line, passes without).
