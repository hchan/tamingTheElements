---
status: idea
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# Players with weak graphics get black boxes, an empty Training box or a match that cannot start.

The WebGL check passes graphics that hold only 2048 pixel pictures (the fighter atlases are up to 4080 wide, so they draw
black with no error) and contexts without the extensions Phaser throws on. It probes WebGL 2 first, which Phaser never
uses. Online never runs it, so such a player is matched and then cannot start. Training shows an empty box and no words.

## Files

- `src/game/boot/webgl-check.ts`
- `src/game/boot/webgl-check.test.ts`
- `src/game/boot/error-screen.ts`
- `src/game/app/online-quick.ts`
- `src/game/app/online-quick.dom.test.ts`
- `src/game/app/training.ts`
- `src/game/app/training-start-fail.dom.test.ts`
