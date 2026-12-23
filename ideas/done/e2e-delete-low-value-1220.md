---
priority: high
status: done
added: 2026-12-20
class: process
---
# Delete five low-value e2e specs (e2e-delete-low-value-1220)

Owner pre-approved. Nightly e2e target 15-30 min. Deleted (measured 2026-12-02 durations): roster24-shot 428 s (cover: ability-fx.spec.ts "cast shots, no page errors" loop), move-wings-knees 56 s (walk pose animation smoke; weak, shot-style), idle-aura-shots 33 s (cover: idle-aura.spec.ts), hero-facing-move-shots 20 s, hero-facing-action-shots 20 s. Total about 557 s. Pins, tiers, durations, raw-waits and touched-specs rows removed.

## Outcome

Shipped: 34c4a9d61 (merged to main).
