---
status: brainstorm
added: 2026-12-17
priority: low
sim: yes
size: S
---

# Assist hit: gem water shards and super icicles share SUPER_BULLET

Found by the assist-hittable T2 builder. Supers correctly never hit the assistant, but gem water shards (an ordinary-shot gem effect) carry the same `SUPER_BULLET` marker, so they cannot hit it either. Goal: give gem shards their own marker (or a flag) so they hit the assistant like ordinary shots, supers still excluded. Sim change, keep SIM_VERSION rules in mind. Parent: [assist-hittable](../in-progress/assist-hittable.md).
