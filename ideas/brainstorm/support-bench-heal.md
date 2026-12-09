---
status: idea
added: 2026-11-28
priority: medium
---

# Support slice B: bench heal ability (sim)

Active hero casts an instant plus `mending` heal on the bench partner, per mille of partner max HP, clamped to `restCap`, halved above 70% HP, shared team support cooldown (about 400 ticks, estimate). Reuses over-time.ts. Needs slice A and the HoT work in hot-dot-abilities. Tests: clamp to restCap, refused in 1v1, venom scaling, tournament balance check. Sim: yes, SIM_VERSION bump, goldens and baselines re-recorded with reason.

Parent: [backline-support-abilities](../done/backline-support-abilities.md) (design and findings there).
