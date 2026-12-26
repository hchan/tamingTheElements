---
status: done
added: 2026-12-19
priority: medium
sim: no
---

# Assist S16: balance measure of yAssist, 2v2 and 3v3, 64 seeds

Source: [mvc-assist-sim-chain](../brainstorm/mvc-assist-sim-chain.md) slice S16. Measurement only, no code change. Bar: every hero within 5.0 pp of the flag-off control (docs/design/dark-flags.md).

## Outcome (2026-12-22)

Superseded by "Result 2v2, 64 seeds" below; kept as the record of the first attempt.

Verdict: NOT MEASURABLE YET. The 5.0 pp bar is not decided; the idea stays in brainstorm, blocked on S12 (AI rules). No outlier heroes: every delta is 0.0 pp, but vacuously.

Why: no agent in `src/core/agents` ever sets the assist command (bit 17, `Cmd.assist`); S12 (AI rules) is not built (`git grep -n "Cmd.assist" src/core/agents` is empty, only `observation-assist.ts` reads the block). `sim:match` has no flag option, but `TTE_SIM_FLAGS=yAssist` (`tools/sim/sim-flag-override.ts`) forces it on. With the flag on and nobody calling, the sim plays exactly as flag off. Measurement: the full tournament JSON `pairs` arrays are identical on and off in both modes, so a 64-seed run would only repeat the same numbers (about 80 min per 2v2 config on this Mac; I did not run it).

Commands (measurement; `--roster released` is all 24 heroes; seeds per pairing are 2 for 2v2 and 1 for 3v3, so these runs are a no-op proof, not a balance estimate):

```
corepack pnpm sim:match --tournament --ruleset arcade --team-size 2 --seeds 2 --roster released --json > .scratch/t2-off.json
TTE_SIM_FLAGS=yAssist corepack pnpm exec tsx tools/sim/run-match.ts --tournament --ruleset arcade --team-size 2 --seeds 2 --roster released --json > .scratch/t2-on.json
corepack pnpm sim:match --tournament --ruleset arcade --team-size 3 --seeds 1 --roster released --json > .scratch/t3-off.json
TTE_SIM_FLAGS=yAssist corepack pnpm exec tsx tools/sim/run-match.ts --tournament --ruleset arcade --team-size 3 --seeds 1 --roster released --json > .scratch/t3-on.json
```

Matches: 552 (2v2) and 276 (3v3) per side. Max hero delta: 0.0 pp in both (measurement). Spread of the flag-off control (measurement, tiny samples, sd of one hero's rate over 23 matches is about 10 pp, so these rates say nothing about balance): 2v2 30.4 to 69.6 %, 3v3 26.1 to 78.3 %.

| hero | 2v2 off % | 2v2 on % | delta pp | 3v3 off % | 3v3 on % | delta pp |
| abyssor | 50.0 | 50.0 | +0.0 | 43.5 | 43.5 | +0.0 |
| brazgor | 52.2 | 52.2 | +0.0 | 43.5 | 43.5 | +0.0 |
| curomo | 37.0 | 37.0 | +0.0 | 26.1 | 26.1 | +0.0 |
| cyclonius | 41.3 | 41.3 | +0.0 | 65.2 | 65.2 | +0.0 |
| durrok | 56.5 | 56.5 | +0.0 | 34.8 | 34.8 | +0.0 |
| echo | 50.0 | 50.0 | +0.0 | 34.8 | 34.8 | +0.0 |
| fiara | 52.2 | 52.2 | +0.0 | 65.2 | 65.2 | +0.0 |
| glimmaw | 60.9 | 60.9 | +0.0 | 56.5 | 56.5 | +0.0 |
| hyalia | 60.9 | 60.9 | +0.0 | 60.9 | 60.9 | +0.0 |
| ishimi | 50.0 | 50.0 | +0.0 | 47.8 | 47.8 | +0.0 |
| kindrel | 54.3 | 54.3 | +0.0 | 47.8 | 47.8 | +0.0 |
| lavax | 43.5 | 43.5 | +0.0 | 39.1 | 39.1 | +0.0 |
| morblass | 58.7 | 58.7 | +0.0 | 52.2 | 52.2 | +0.0 |
| nykra | 47.8 | 47.8 | +0.0 | 34.8 | 34.8 | +0.0 |
| ouroth | 50.0 | 50.0 | +0.0 | 56.5 | 56.5 | +0.0 |
| pax | 47.8 | 47.8 | +0.0 | 52.2 | 52.2 | +0.0 |
| quarrak | 56.5 | 56.5 | +0.0 | 78.3 | 78.3 | +0.0 |
| rokcore | 54.3 | 54.3 | +0.0 | 34.8 | 34.8 | +0.0 |
| sindarosa | 30.4 | 30.4 | +0.0 | 78.3 | 78.3 | +0.0 |
| treenoc | 37.0 | 37.0 | +0.0 | 30.4 | 30.4 | +0.0 |
| umbrel | 34.8 | 34.8 | +0.0 | 39.1 | 39.1 | +0.0 |
| vortigal | 45.7 | 45.7 | +0.0 | 69.6 | 69.6 | +0.0 |
| wispera | 58.7 | 58.7 | +0.0 | 47.8 | 47.8 | +0.0 |
| zephra | 69.6 | 69.6 | +0.0 | 60.9 | 60.9 | +0.0 |

Unblocked (2026-12-23, assist-ai-knob-override-1223): S12 is built, and the tools' ScriptedAI now passes `assistCallOn` when `TTE_AI_KNOBS=assist` is set (tools/sim/ai-knob-override.ts; unset, outputs are byte-identical). The "on" run needs both variables, so the AI actually calls and the flag is on:

```
TTE_SIM_FLAGS=yAssist TTE_AI_KNOBS=assist corepack pnpm exec tsx tools/sim/run-match.ts --tournament --ruleset arcade --team-size 2 --seeds 64 --roster released --json > .scratch/t2-on.json
```

(the "off" run is unchanged; `balance:compare` prints a WARN line and records `aiKnobs` in params for the on run; `balance:record` refuses the variable).

## Result 2v2, 64 seeds (2026-12-23, assist-s16-progress-1223): NO-GO

Where it ran: Mac, through cpu-slot (`TTE_CPU_LOAD_WAIT=1`). `gpu:submit` only takes an art `queue.json` for gpu-queue.py (no tsx sim job), so no PC job id exists; the PC was up (pc:probe) but unusable for this. Off: `corepack pnpm exec tsx tools/sim/run-match.ts --tournament --ruleset arcade --team-size 2 --seeds 64 --roster released --json` (about 75 min); on: the same with `TTE_SIM_FLAGS=yAssist TTE_AI_KNOBS=assist` (about 74 min). Smoke first (2 seeds): on JSON differs from off (assist used). Measurement, 17664 matches per side, 1472 games per hero.

Verdict: NO-GO. Two heroes move 5.0 pp or more (win rate on minus off, measurement; the CI95 of an on-off difference at 1472 games per side is about 3.6 pp by estimate, so these two are near noise, but the bar is the bar):

| hero | off % | on % | delta pp |
| zephra | 51.5 | 56.7 | +5.2 |
| ishimi | 52.4 | 57.5 | +5.1 (5.03 by score) |
| treenoc | 47.2 | 42.3 | -4.9 |
| brazgor | 55.6 | 59.4 | +3.8 |
| ouroth | 50.7 | 47.4 | -3.3 |
| abyssor | 46.8 | 50.0 | +3.2 |
| vortigal | 46.3 | 43.8 | -2.5 |

The other 17 heroes move under 2.4 pp. Totals: end reasons off ko 17663, stalemate 1, timeout 0; on ko 17664, stalemate 0, timeout 0. Mean match length 8253 ticks off, 8074 on. Fire-vs-water element cell 0.438 off, 0.402 on. Raw JSON: `.scratch/assist-s16-balance-measure-1219/t2-{off,on}.json` (gitignored, in the builder worktree). 3v3 was not run (WP was 2v2).

## Final result (2026-12-25): GO in 2v2 and 3v3

Measured on main 822191297 (SIM 181, Orbs on), flag off and on from the same commit, 17664 matches per side in each mode, 1472 games per hero.

- 2v2, seed base 1001: largest move brazgor +3.3 pp. Averaged with the first run, as set out beforehand: brazgor +3.6, ishimi +3.4, zephra +3.4, ouroth -2.9, abyssor +2.8, vortigal -2.6, treenoc -1.7; every other hero under 2.9 (the first run recorded them only as "under 2.4"). No hero reaches 5.0 pp. The first run was made before Orbs were on, so the average spans two versions of the sim.
- 3v3, seeds 1 to 64: largest moves brazgor -3.8, glimmaw +3.6, umbrel +2.4, curomo -2.4. No hero reaches 5.0 pp.
- Seen on the way, not caused by the assist: 3v3 itself is uneven with the assist off (lavax 30.2 %, treenoc 33.9 %, abyssor 34.5 %; sindarosa 65.1 %, glimmaw 61.2 %).

The go-live is the last step of [mvc-assist-sim-chain](../brainstorm/mvc-assist-sim-chain.md).
