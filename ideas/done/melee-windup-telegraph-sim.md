---
status: done
added: 2026-11-28
sim: yes | size: M | blocked-by: HELD until the night is pushed (no sim-changing brief while NOT PUSHED), single sim claim
priority: medium
---

# Melee wind-up telegraph needs a sim change

Goal: give melee strikes a readable wind-up before the hit lands. The view cannot show it today because the sim resolves a melee hit on the same tick as the input; a wind-up needs a delay state in the sim. This is the "sim wind-up delay (SIM_VERSION bump)" left open in [ability-telegraphs](../done/ability-telegraphs.md).

HELD: do not launch while the newest nightly status says `pushed:false`. This is a sim brief: it needs the single sim claim (`pool:check --sim yes --claim`).

Files (to confirm by an Opus planner first): `src/core` strike and ability resolution, `SIM_VERSION`, golden replays and balance baselines (re-record with a stated reason), then a view cue reading the wind-up state.

Acceptance: planner note in `.scratch/`; determinism tests and goldens green after a stated re-record; balance compare within tolerance; real-game screenshot of the wind-up. `gate:commit` in the worktree before merge.

Closed 2026-12-10: parked for the release cut (post-release), plan attached.

## Plan summary (Opus planner, 2026-12-09)

VERDICT PARK. Default-on before the Dec 22 sim freeze is unsafe (every melee change needed 1-3 retunes). A flag-off merge is only acceptable if the nightly pushed and Ouroth merged by Dec 16 and it is green by Dec 19; otherwise park.

Design: Arcade-only flag withWindup (bit 9, default off); the strike goes live at spawnTick + windupTicks; the wind-up comes out of delayAfterAttackTicks; parry/guard/dodge key off the landing tick; the AI needs a soonestShot delay.
Tasks: T1 sim core (M), T2 AI (S), T3 golden (S), T4 doc (S), serial under the sim claim; T5 view (M), parallel after T1.
Safe alternative: an AI-opponent-only telegraph in the game layer (tour-match.ts:101), with no src/core change.
