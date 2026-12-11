---
status: done
priority: low
added: 2026-12-08
---

# Arcade 2v2 baseline check at SIM 150

Claim to check (roll-cross builder, mvc-roll-cross-slice): the Arcade 2v2 baseline at SIM 150 with the roll OFF fails its tolerance for brazgor, kindrel and wispera.

Result: stale claim, not reproduced. No code change, no re-record.

Measured on main merged into this branch (SIM_VERSION 150), `TTE_CPU_LOAD_WAIT=1 pnpm balance:compare --ruleset arcade --team-size 2` (arcade, 8 seeds, same params as `tests/fixtures/balance/arcade-2v2-baseline.json`): every one of the 24 heroes is +0.0pp against the baseline (tolerance 5.0pp). brazgor 56.0 -> 56.0, kindrel 46.2 -> 46.2, wispera 54.3 -> 54.3. Stalemates 0 -> 0, timeouts 0 -> 0. Range 42.4% (curomo) to 56.0% (brazgor, ishimi), inside the fun-gate band.

`pnpm exec vitest run --project repo tests/repo/balance-gate.test.ts`: 21 of 21 pass.

Likely cause of the claim: it was measured on an older base, before SIM 149 re-recorded the 2v2 baseline (see support-2v2-baseline-refit).
