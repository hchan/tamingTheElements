---
status: done
priority: medium
added: 2026-12-10
---
# Bench heal AI (ARCADE_AI_BENCH_HEAL_ON) 2v2 at 64 seeds

Measurement only: no committed change to `src/` or `tools/`, no SIM_VERSION bump, no baseline re-record. Goal: GO or NO-GO for `ARCADE_AI_BENCH_HEAL_ON` (src/core/agents/scripted-ai/arcade-ai.ts), which the parent ([support-bench-heal](../brainstorm/support-bench-heal.md) / [backline-support-abilities](backline-support-abilities.md)) said needs 64+ seeds to separate signal from noise.

Method (2026-12-10): two scratch copies of the tree (`src`, `tools`, `tests/fixtures`, after fast-forward to main), `.scratch/on` and `.scratch/off`; only `ARCADE_AI_BENCH_HEAL_ON` differs (`Boolean(1)` vs `Boolean(0)`). The worktree `src` and `tools` were not edited. Both runs detached in their own session, under cpu-slot:
`TTE_CPU_LOAD_WAIT=1 TTE_CPU_SLOT_NO_CANCEL=1 TTE_CPU_SLOT_TIMEOUT_MS=14400000 tsx tools/ci/cpu-slot.ts -- tsx tools/sim/balance.ts --ruleset arcade --team-size 2 --seeds-2v2 64 --out ../<on|off>.json`
(the 24-hero released set; `--roster full` cannot combine with `--team-size 2`). The runs sat in the cpu-slot queue for hours; the first launch was cancelled by cpu-slot (branch equal to main, hence `TTE_CPU_SLOT_NO_CANCEL=1`).

Result (measurements, 17664 matches per run, stalemates 0 and timeouts 0 in both): verdict GO. Largest flag-on minus flag-off move is sindarosa -2.8pp; every hero is within the 5.0pp gate, none past 5pp.
- On minus off, per hero (pp): abyssor -2.2, brazgor +0.9, curomo -1.6, cyclonius +1.1, durrok +0.8, echo +0.5, fiara -1.5, glimmaw +0.2, hyalia +0.4, ishimi +2.1, kindrel 0.0, lavax +1.1, morblass +0.6, nykra -0.8, ouroth +1.4, pax +0.5, quarrak +0.2, rokcore -0.8, sindarosa -2.8, treenoc +0.6, umbrel -0.9, vortigal +1.0, wispera -0.9, zephra +0.3.
- Win rates off -> on: sindarosa 44.3 -> 41.5, abyssor 49.2 -> 47.0, ishimi 51.4 -> 53.5.
- Control agreement: the flag-off zephra 54.3% matches the flag-off control in [pax-tusks-2v2-64seed](pax-tusks-2v2-64seed.md) (same code path), a sanity check on determinism.
- Against the 8-seed `arcade-2v2-baseline.json` (a noisy reference): flag on fails only on zephra (48.9 -> 54.6, +5.7pp); flag off fails on the same hero (+5.4pp). That is baseline noise, not the flag (on minus off for zephra is +0.3pp).
- Caveat (estimate): per-hero 64-seed noise is about 1pp, so moves of 2pp or more (sindarosa, abyssor, ishimi) may be partly noise; the flag does not push any hero near the gate.

Remaining: the flag only gates the AI press; the ability itself, SIM_VERSION bump and golden/baseline re-record (with the 2v2 baseline re-recorded at more seeds, stated reason) belong to the build slice. Raw reports were `.scratch/on.json` and `off.json` in the worktree (not committed).
