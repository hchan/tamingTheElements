---
status: done
added: 2026-12-23
priority: medium
sim: no
class: feature
---

# Delayed hyper: the HYPER x2 / TEAM HYPER banner has no renderer

Found by delayed-hyper-s10-proof-1223. EventFx calls `sink.banner?.(label)` (event-fx.ts:150) but `createPhaserFxSink`
(src/game/fx/phaser-fx-sink.ts) implements no `banner`, so the S5 counter never shows in the real game: the chained-hyper shot
(docs/qa/delayed-hyper-team-chain.png) has the cut-in and partner swap but no HYPER x2 / TEAM HYPER text. Add a centre text
banner in the sink (clear of the cut-in band lanes, static under reduced motion), a probe in test-hook, and extend
tests/e2e/delayed-hyper-shot.spec.ts to assert the label and re-shoot.

## Outcome

`createPhaserFxSink` now implements `banner` (src/game/fx/hyper-banner-view.ts): a gold low-centre text drawn above the cut-in portrait, clock held while the cut-in is up, static under reduced motion, probed as `__TTE__.arena.fx().banner`. Unit tests: src/game/fx/hyper-banner-view.test.ts (fails on main: the sink has no `banner`). E2E: tests/e2e/delayed-hyper-shot.spec.ts asserts HYPER x2 then TEAM HYPER; real-game shot docs/qa/delayed-hyper-team-chain.png shows TEAM HYPER over the Glacier Crash cut-in.
