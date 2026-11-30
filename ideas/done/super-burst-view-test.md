---
status: done
added: 2026-11-30
sim: no
size: S
---
# Unit test for src/game/fx/super-burst-view.ts

`pool:check --next` lists super-burst-view.ts as untested. Only super-runner.test.ts reaches it indirectly (asserts `shown().element` with a chaining fake that records nothing). Add `super-burst-view.test.ts` with a recording fake Graphics (Proxy, as in cast-fx-paint.test.ts) asserting exact draw calls: clear each frame, depths, the glow blend mode, fill and stroke calls per path, ember circles, `shown()` read-out, expiry unhooking `postupdate`, restart, and dispose. Mutation checks included. No behaviour change.
