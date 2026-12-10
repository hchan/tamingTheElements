---
status: done
added: 2026-12-10
priority: medium
---

# Burning retune (withOverTime, Arcade 2v2): NO-GO, flag stays off

Slice of [hot-dot-abilities](../brainstorm/hot-dot-abilities.md). Question: does a softer burning (stack cap 1, or cap 2 with 1 HP per pulse) bring the withOverTime flag inside the balance tolerance so it can go live?

Verdict: **NO-GO.** No src change, no SIM_VERSION bump, no golden or baseline touched; the flag stays off.

## Measurements (Arcade 2v2, 24 released heroes, 16 seeds, AI level 3, vs `tests/fixtures/balance/arcade-2v2-baseline.json` which has 8 seeds; tolerance 5.0pp; measurement)

| run | races over tolerance | worst deltas |
|---|---|---|
| flag off (control) | 0 | glimmaw -4.7, ishimi +3.6, vortigal -3.5 (seed noise only) |
| flag on, cap 3, 2 HP (current) | 5 (hyalia, ishimi, lavax, ouroth, umbrel, wispera: 6 rows FAIL) | ishimi +9.8, wispera -8.2, lavax +7.9, ouroth +7.3, umbrel -6.0 |
| flag on, cap 1, 2 HP | 5 (hyalia, ishimi, ouroth, rokcore, vortigal, wispera: 6 rows FAIL) | ishimi +11.2, wispera -9.5, vortigal -6.5, ouroth +6.2, hyalia +5.9 |
| flag on, cap 2, 1 HP | not run (stopped by the coordinator's request for a verdict) | n/a |

Win-rate range with the flag on: cap 3 from 39.1% (treenoc) to 68.3% (glimmaw); cap 1 from 40.2% to 65.4%. Style: melee vs ranged 53.0% (base) to 49.6% (cap 1) and 49.5% (cap 3). 1v1 was not measured.

## Why

Lowering the burn cap barely moves the failing set: the big movers are Ishimi, Wispera, Hyalia (venom riders: Slime Blast, Stinging Filament, plus the halved healing) and Ouroth/Lavax (burn riders), and cap 1 made Ishimi and Wispera slightly worse. The shift is driven by venom and mending plus the instant-heal halving, not by the burn stack cap, so a burn-only knob cannot recover it. The skipped cap 2 / 1 HP variant weakens burn further than cap 1, so it is not expected to fix the venom-driven rows.

## Gaps and next steps

- Cap 2 / 1 HP run not completed; 1v1 not run.
- A real retune needs the venom and mending numbers (OT_VENOM_HEAL_PM, OT_HEAL_INSTANT_PM, venom pulse) in the same sweep, or an AI that stops feeding on them; file that separately if wanted.
- How it was measured (not committed): a dev-only `--ot` and `--seeds N` option on `tools/sim/balance.ts` threading `withOverTime: true` into `run-match-sim.ts` flags, and a trailing optional `maxStacks` argument on `applyOt` read inside the function. Raw outputs were in the worktree `.scratch/`.
