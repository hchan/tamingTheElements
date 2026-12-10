---
status: done
added: 2026-11-30
sim: yes
size: S
priority: medium
---

# Apocalypse core sim command (split from archon-apocalypse)

Behind a new flag `withApocalypse` (default off): when the round timer is at or under about 500 ticks and the team meter is full, a command spends the whole meter and damages every enemy for a share of max life, once per team per round, emitting an `apocalypse` event. Spec is in the FUN-DESIGN Apocalypse note. Tests: flag on and off, determinism property test, goldens unchanged with flag off. Opus plans first (balance). Sim hold applies.

## Remaining (trimmed 2026-12-10)

Live since SIM 155 (apocalypse-golive-flip, see ideas/done) with its cue and view (apocalypse-cue-view-slice, see ideas/done): flag on, goldens and Arcade baselines re-recorded, balance GO. Left: `withApocalypse` as a real ruleset flag only if netcode needs a handshake bit (the Super-hold input is in, dark: APOCALYPSE_HOLD_ENABLED, see ideas/done/apocalypse-super-hold-dark.md).

## Closed 2026-12-10 (idea housekeeping)

Live since SIM 155 via [apocalypse-golive-flip](apocalypse-golive-flip.md); only an optional netcode ruleset flag (`withApocalypse` handshake bit) remains, to be filed fresh if netcode needs it.
