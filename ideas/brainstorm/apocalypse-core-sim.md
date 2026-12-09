---
status: idea
added: 2026-11-30
sim: yes
size: S
priority: medium
---

# Apocalypse core sim command (split from archon-apocalypse)

Behind a new flag `withApocalypse` (default off): when the round timer is at or under about 500 ticks and the team meter is full, a command spends the whole meter and damages every enemy for a share of max life, once per team per round, emitting an `apocalypse` event. Spec is in the FUN-DESIGN Apocalypse note. Tests: flag on and off, determinism property test, goldens unchanged with flag off. Opus plans first (balance). Sim hold applies.
