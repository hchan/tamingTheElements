---
status: done
priority: low
added: 2026-12-08
sim: yes
size: S
---

# Apocalypse core sim, dark slice

Goal: `APOCALYPSE_ENABLED` (default false) plus the `apocalypse` event (kind 88): in the last `APOCALYPSE_WINDOW_TICKS` of a normal round, a Super command with a full meter spends it and hits every enemy for a share of max life, once per team per round. Parent: ideas/brainstorm/apocalypse-core-sim.md.

Shipped dark: `APOCALYPSE_ENABLED` (data/arcade.ts, false), `apocalypse` event 88 (SILENT in arcade-cues), `systems/arcade/apocalypse.ts`, wired in `arcadeSuperSystem`. No SIM_VERSION bump (flag off changes nothing). Choices made: the trigger is the Super command itself while the window is open with a full meter (no hold timer, no new Cmd bit, no new state slot); the once-per-round bit is `APOCALYPSE_USED_FLAG` (1 << 16) in `pressUsed`, which the round reset already zeroes; damage lands at once and the 16-tick freeze follows (the design note said freeze first). Tests: `apocalypse.test.ts`.
