---
status: done
added: 2026-12-17
priority: high
---

# Nightly red: responsive.spec battle canvas 120 px below the viewport (2026-12-17)

Nightly on b16dc1c: 9 reds in tests/e2e/responsive.spec.ts (line 111 at every viewport, line 204 resize mid-battle). Cause: 2c25dd9fa (cinematic-screen-heading-one) changed two `mountNode.replaceChildren(host)` calls in src/game/app/flow-screens.ts to `append(host)`. For the cinematic screen that is intended (keeps the srOnly h1), but the story-battle screen (`startBattle`) also lost its replace, so the visible "Loading..." h1 stayed in flow above `#game` and pushed the canvas past the viewport bottom.

Fix: `startBattle` uses `replaceChildren(host)` again. Test: src/game/app/flow-battle.dom.test.ts (no "Loading" text and one child in `#battle` once the game host is mounted).

Closed 2026-12-19: shipped in 8b684dd19
