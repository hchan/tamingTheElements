---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---
# Weak tests: src/game/fx gem-view through status-ring (round c)

Pinned exact values (measured twice), each file proven by one production mutation that fails a test in that file (reverted):
- gem-view.test.ts: burst fill count 10 (mutation: fillPath -> closePath)
- glimmaw-fx.test.ts: lure bulb.x 64 (mutation: stalk reach 58 -> 50 gives 56)
- gnarlroot-paint.test.ts: trigger glow-layer draw count 6 (mutation: drop thorn-tip fillTriangle gives 4)
- hazard-marks.test.ts: chevrons mark count 4 (mutation: n reset 0 -> 1 gives 5)
- hit-debris.test.ts: earth piece dy 110.7069 (mutation: gravity*t*t -> gravity*t gives 118.8)
- hyalia-zephra-abyssor-fx.test.ts: bellPulse 3 rings, staticMote head.x 110 (mutation: start offset 10 -> 12 gives 112)

Skipped on purpose: hit-mark and hit-feel (the weak lines read self-set table constants), grave-tusks-paint rise (self-set 0.22).

## Still weak (exact list)
gem-view.test.ts (BURST_DEPTH line 119), gnarlroot-paint.test.ts (line 45), grave-tusks-paint.test.ts, hit-debris-view.test.ts, hit-feel.test.ts, hit-mark.test.ts, hyalia-zephra-abyssor-fx.test.ts (lines 64, 92, 112 length checks), idle-aura-earth-water-pins.test.ts, idle-aura-lines.test.ts, idle-aura-paint.test.ts, idle-aura-view.test.ts, idle-aura.test.ts, impact-view.test.ts, kindrel-fx.test.ts, ouroth-fx.test.ts, own-element-fx.test.ts, own-element-view.test.ts, pop-lanes.test.ts, quarrak-fx.test.ts, quarrak-hit-fx.test.ts, resonance-chime-paint.test.ts, shock-parts.test.ts, shock-view.test.ts, spore-specks.test.ts, stage-ambient.test.ts, status-dot-view.test.ts, status-ring-art.test.ts, status-ring.test.ts
