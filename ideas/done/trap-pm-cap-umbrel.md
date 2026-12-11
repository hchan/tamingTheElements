---
status: done
added: 2026-11-28
priority: medium
---

# Cap the damagePm a trap hit uses (Umbrel outlier retune)

Chosen retune from `ideas/brainstorm/umbrel-trap-damage-outlier.md` (Findings, option 1). Umbrel's spike trap hits for 39.4 because trap damage is `max(18 * damagePm / 1000, 20)` and Umbrel's `damagePm` is 2032, the highest of any damage-trap owner (next: Fiara 1470).

Change: new `TRAP_PM_CAP = 1500` in `src/core/data/arcade-traps.ts`; in `src/core/sim/systems/arcade/hit.ts` use `Math.min(pm, TRAP_PM_CAP)` for the trap base. Heroes at or below 1500 are unchanged. Estimate (arithmetic, not simulated): Umbrel per hit 39.4 to about 29, damage share 13.2% to about 10%.

Do next: bump SIM_VERSION with the stated reason (Umbrel trap outlier), re-record only the goldens that move, repeat the 24-hero trap harness (`tools/sim/trap-ablation/`) for 8+ seeds at Normal and Hard first to confirm the outlier repeats; acceptance: Umbrel share under 7% to 10%, all other heroes' per-hero trap damage unchanged.

Done (SIM_VERSION 128): cap is 1540, not 1500 (Kindrel is 1537, so 1500 would also trim it). Go/no-go passed: Umbrel share 15.1% vs Ouroth 7.3% at Normal (2.07x), 14.4% vs Fiara 8.1% at Hard (1.78x). After: 11.7% and 11.5%, Spike 39.3 -> 30.1 per hit; the 7 to 10% aim was not reached. Numbers in docs/BALANCE.md.
