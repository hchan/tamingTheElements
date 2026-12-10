---
status: idea
added: 2026-11-30
sim: yes
size: S
priority: medium
---

# Apocalypse core sim command (split from archon-apocalypse)

Behind a new flag `withApocalypse` (default off): when the round timer is at or under about 500 ticks and the team meter is full, a command spends the whole meter and damages every enemy for a share of max life, once per team per round, emitting an `apocalypse` event. Spec is in the FUN-DESIGN Apocalypse note. Tests: flag on and off, determinism property test, goldens unchanged with flag off. Opus plans first (balance). Sim hold applies.

## Remaining (trimmed 2026-12-10)

Shipped: sim command behind `APOCALYPSE_ENABLED` (de4ade9ae, event 88, tests), AI use behind the flag (Normal last 150 ticks, Hard from window start, Easy never), and the go-live balance measurement (apocalypse-golive-measure-slice: 1v1 and 2v2 within 5.0pp, balance GO; see ideas/done). Left, all go-live flip work: the Super-hold-30-ticks input, cue, view and player-facing word, the SIM_VERSION bump with golden re-record when `APOCALYPSE_ENABLED` flips on, and `withApocalypse` as a real ruleset flag only if netcode needs a handshake bit.
