---
status: idea
added: 2026-12-21
size: M
priority: high
sim: no
class: chore
---

# Make each e2e page boot cheaper

Goal: spec trims keep failing because page boots dominate (arcade-defence.spec.ts: 6 boots of 4-8 s in a 59 s spec). Merging boots is a dead end, so profile boot (page load to menu/match ready) and cut cost per boot, in test/dev builds only or without player-visible change. Target: boots at least 20% faster for the full e2e at 30 min or less.
