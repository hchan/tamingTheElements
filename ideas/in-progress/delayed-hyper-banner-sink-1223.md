---
status: in-progress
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
