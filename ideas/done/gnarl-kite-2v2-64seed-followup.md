---
status: done
priority: low
added: 2026-12-10
---
# Gnarl kite 2v2 64-seed on/off measurement

Closes the gap left by [treenoc-gnarl-kite-balance-measure](treenoc-gnarl-kite-balance-measure.md) (1v1 was GO, 2v2 not run). Measurement only: no retune, no baseline re-record, no SIM bump.

Method (measurement, 2026-12-10): Arcade 2v2 (`--ruleset arcade --team-size 2`), 64 seeds (17664 matches per run, 24-hero released set as in ARCADE_2V2_PARAMS), run with `--record` into scratch files. Two copies of the same tree (`src` plus `tools/sim`, after `git merge main`) in `.scratch/on` and `.scratch/off`; only `GNARLROOT_ENABLED` and `ARCADE_AI_GNARL_ON` differ (true vs false). The seed count came from a `.scratch` copy of `tools/sim/balance.ts` (`SEEDS` env); `balance.ts` and `src` in this branch are unchanged (`git diff main -- src` empty). Each run took about 90 minutes under shared load.

Result (win rate off -> on, pp delta):
- Treenoc 47.8 -> 48.0 (+0.2). Kite adds about nothing in 2v2 either.
- Largest moves: cyclonius +1.1, hyalia -1.1, umbrel +0.9, kindrel -0.6, lavax +0.5, nykra +0.5, sindarosa +0.5, abyssor +0.4; the rest 0.5 or less. Max absolute move 1.1pp.
- Stalemates 0 -> 0, timeouts 0 -> 0 (of 17664).

Verdict: GO against the 5pp gate (max move 1.1pp, no hero near 5pp; with 64 seeds the noise is below the 1v1 16-seed figure). Combined with the 1v1 GO, enabling both flags is balance-safe. Whether to enable is a design call: the kite gives Treenoc about +0.2pp (2v2) and +0.3pp (1v1), so it is a behaviour change, not a strength change.

Parent: [signature-slot3-treenoc](../brainstorm/signature-slot3-treenoc.md).
