---
status: idea
added: 2026-11-30
sim: yes
size: S
priority: medium
---

# Apocalypse core sim command (split from archon-apocalypse)

Behind a new flag `withApocalypse` (default off): when the round timer is at or under about 500 ticks and the team meter is full, a command spends the whole meter and damages every enemy for a share of max life, once per team per round, emitting an `apocalypse` event. Spec is in the FUN-DESIGN Apocalypse note. Tests: flag on and off, determinism property test, goldens unchanged with flag off. Opus plans first (balance). Sim hold applies.

## Remaining (after apocalypse-core-sim-dark-slice, 2026-12-10)

Done: the sim command behind `APOCALYPSE_ENABLED` (off), event 88, tests. Done 2026-12-10 (apocalypse-core-sim): AI use behind the flag (Normal last 150 ticks, Hard from the window start, Easy never; `ArcadeView.apocalypseLeft` is absent with the flag off, so goldens and balance are unchanged). Left: the Super-hold-30-ticks input (the slice uses the plain Super command in the window), cue, view and the player-facing word, the SIM_VERSION bump and balance run when the flag goes on, `withApocalypse` as a real ruleset flag if netcode needs a handshake bit.

Measured 2026-12-10 (apocalypse-golive-measure-slice): flag on, arcade full 1v1 and 2v2 balance:compare both within 5.0pp of baseline (max +0.5pp / -2.2pp), all 24 heroes 41.6-57.6% in 1v1; balance GO. Remaining go-live work above still open.
