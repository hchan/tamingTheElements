---
status: done
priority: medium
added: 2026-12-10
---
# Fiara Ember Flutter balance measurement

Goal: measure Arcade 1v1 full roster and 2v2 win rates with `EMBER_FLUTTER_ENABLED = true` and `ARCADE_AI_FLUTTER_ON = true`. The flip was made only in a scratch copy (`.scratch/on`, rsync of the worktree, not committed); the worktree is unchanged, `git diff main -- src tools` empty. Measurement only: no retune, no baseline re-record, no SIM bump. Method from [sindarosa-ash-maw-balance-measure](sindarosa-ash-maw-balance-measure.md) and [pax-tusks-2v2-64seed](pax-tusks-2v2-64seed.md). No src/core or tools/sim change on main between the measurement base 7a20cc97f and the merged HEAD, so on and off are like for like.

Commands (measurement, run in the scratch copy for "on", in the worktree for "off", each via `cpu:slot` with `TTE_CPU_LOAD_WAIT=1`, detached; Mac load1 was 50 to 70 so each queued for hours):
- `pnpm balance:compare --ruleset arcade --roster full --out on1v1.json` (and `off1v1.json`)
- `pnpm balance:compare --ruleset arcade --team-size 2 --seeds-2v2 64 --out on2v2.json` (and `off2v2.json`)

Result (measurement, 2026-12-10):
- Arcade 1v1 full roster (24 heroes, 16 seeds): control (flags off) reproduces arcade-full-baseline exactly (every hero +0.0pp). Flags on: no hero beyond 5pp. Fiara 51.4 -> 51.4 (+0.0pp). Largest: echo -1.1, kindrel +0.8, rokcore +0.8, brazgor +0.6. Stalemates 2 -> 2, timeouts 0 -> 0. Melee vs ranged 44.5% -> 44.4%. Fiara's flutter has no 1v1 effect at all, so the AI rule rarely plants it decisively.
- Arcade 2v2 (64 seeds) flags on vs the 8-seed arcade-2v2-baseline (not the control; see below): Fiara 53.3 -> 54.8 (+1.5pp). Two heroes exceed 5pp, zephra +5.3 and quarrak -5.1 (pax -4.7), none are Fiara. Stalemates 0 -> 1, timeouts 0 -> 0. Melee vs ranged 52.6% -> 51.1%.
- 64-seed flags-off control (`off2v2`, 17664 matches, stalemates 0, timeouts 0): confirms the zephra/quarrak/pax moves are baseline noise (control alone has zephra 54.3, quarrak 50.9, pax 50.2). Flag on minus flag off (the real effect, pp): fiara +4.1 (50.7 -> 54.8), hyalia +2.3, cyclonius -1.0, abyssor -0.8, sindarosa -0.8, all others within 0.7. Stalemates 0 -> 1, timeouts 0 -> 0, melee vs ranged 51.4% -> 51.1%.

Verdict: GO against the 5.0pp per-hero gate, with a watch. Fiara's own 2v2 gain is +4.1pp (flag-attributable, 0.9pp under the gate); 1v1 is +0.0pp. In 2v2 the flutter helps Fiara noticeably, so a future retune should lean on the 2v2 number (hyalia +2.3 is likely noise, unverified). No other hero moves beyond 1.0pp.
Remaining: flip both flags with SIM_VERSION bump and re-recorded goldens/baselines (separate sim brief; record the 2v2 baseline at more seeds). Parent: ../brainstorm/signature-slot3-fiara.md.
