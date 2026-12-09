---
status: idea
added: 2026-11-28
sim: yes | size: M | blocked-by: HELD until the night is pushed (no sim-changing brief while NOT PUSHED), single sim claim
priority: medium
---

# Melee wind-up telegraph needs a sim change

Goal: give melee strikes a readable wind-up before the hit lands. The view cannot show it today because the sim resolves a melee hit on the same tick as the input; a wind-up needs a delay state in the sim. This is the "sim wind-up delay (SIM_VERSION bump)" left open in [ability-telegraphs](../done/ability-telegraphs.md).

HELD: do not launch while the newest nightly status says `pushed:false`. This is a sim brief: it needs the single sim claim (`pool:check --sim yes --claim`).

Files (to confirm by an Opus planner first): `src/core` strike and ability resolution, `SIM_VERSION`, golden replays and balance baselines (re-record with a stated reason), then a view cue reading the wind-up state.

Acceptance: planner note in `.scratch/`; determinism tests and goldens green after a stated re-record; balance compare within tolerance; real-game screenshot of the wind-up. `gate:commit` in the worktree before merge.
