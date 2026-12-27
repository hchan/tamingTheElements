---
status: done
added: 2026-11-12
sim: yes (forced tag-swap move; SIM_VERSION bump) | size: medium
priority: medium
---

# Snapback

Source of the idea: Marvel vs Capcom 2. A move that forces the opponent to swap to their next hero, breaking a hero's momentum or saving a low-life partner. Fits Tag; a meter cost and a long recovery keep it fair.

Progress (2026-12-10): dark data slice landed (`src/core/data/arcade-snapback.ts`, flag off, FUN-DESIGN 2.32); sim wiring still open.

Progress (2026-12-10): dark sim function `forceSnapback` landed in `src/core/sim/systems/arcade/snapback.ts` (flag off, uncalled; see `ideas/done/snapback-forced-swap-dark.md`); remaining: the triggering button and the SIM_VERSION-bumped wiring.

## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)

No stale claim: no snapback commit on main after 2026-12-10 (`forceSnapback` still uncalled, flag off). Real next slice: the triggering input plus wiring in the swap slot behind the dark flag (sim yes; the assist chain's bit-17 and swap-slot work is on main, so this is no longer blocked), then a balance measure before any bump. The assist input binding took the first free keys, so pick a binding that does not collide (see assist-input-binding).

## Outcome

Declined on 2026-12-27. A player cannot force the opponent to swap, and will not be able to this year.

- On main: the data (`src/core/data/arcade-snapback.ts`, `SNAPBACK_ENABLED = false`) and `forceSnapback` in `src/core/sim/systems/arcade/snapback.ts`. Nothing calls it and no input triggers it.
- Unmerged, on local branch `worktree-agent-a5d78f173f7e364ba` (commits e6bd14138, c5a0e51cc, 49487fd91, 2026-12-23): a `snapbackStep` call in the swap slot of `src/core/sim/step.ts` (guard held plus super press, still behind the off flag), three tests, and notes. Its own notes say the full gate did not pass (the PC job was cancelled), that the check that the attacker can act is missing and that no committed test covers the call from `step.ts`. The branch was not merged, moved or deleted.
- Why not now: making it live needs those gaps closed, a balance measure and a SIM_VERSION bump with new goldens, for a new move nobody has tried in play.
- What a player loses: one Tag mechanic (breaking a hero's momentum, or rescuing a partner by forcing a swap).
- `docs/FUN-DESIGN.md` 2.32 still calls go-live planned; this triage did not edit it.
