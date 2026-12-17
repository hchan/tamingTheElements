---
status: in-progress
added: 2026-12-17
priority: low
sim: yes
size: S
---

# Assist hit: gem water shards and super icicles share SUPER_BULLET

Found by the assist-hittable T2 builder. Supers correctly never hit the assistant, but gem water shards (an ordinary-shot gem effect) carry the same `SUPER_BULLET` marker, so they cannot hit it either. Goal: give gem shards their own marker (or a flag) so they hit the assistant like ordinary shots, supers still excluded. Sim change, keep SIM_VERSION rules in mind. Parent: [assist-hittable](assist-hittable.md).

## Progress
- 2026-12-17: built. New per-entity assist field `AssistE.shard` (ASSIST_E 1 -> 2), set by `markGemShard` in `projectile.ts` `gemSplit` only when the assist block exists; `shotHitsAssistant` lets a marked shard through (after its split grace), unmarked SUPER_BULLET (super icicles) stays excluded. Hash-neutral without the assist block (goldens byte-identical, SIM_VERSION 166); assist-match state grows by MAX_ENTITIES ints. Tests in `assist-hit.test.ts`; FUN-DESIGN 2.31b line. determinism-reviewer: no Blocker/Major; minor left open: no `version.ts` note that yAssist-on hashes change (block 74 -> 138 ints, dark flag).
