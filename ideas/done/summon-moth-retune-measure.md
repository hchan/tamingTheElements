---
status: done
priority: low
added: 2026-12-08
---

# Summon moth: retune and re-measure (NO-GO)

Goal: re-decide go-live of `withSummons` after retuning the Ember Moth (ideas/brainstorm/summon-temporary-minions.md, ideas/done/summon-moth-golive-slice.md).

Retune tried (one round, no further): MOTH_DAMAGE 20 -> 14, MOTH_STEP_PX 4 -> 3 (MOTH_BLAST_PX 56 unchanged). Measured with `withSummons: true` forced in tools/sim/run-match-sim.ts (scratch edit, reverted), `TTE_CPU_LOAD_WAIT=1 pnpm balance:compare`, tolerance 5.0pp.

Arcade 1v1 full roster: FAIL. Brazgor +10.9pp (was +14.2), Ouroth +6.6pp (was +10.6); Rokcore now +0.0pp, the rest within 3.2pp. Two heroes still outside 5.0pp.

Arcade 2v2: FAIL, and different heroes drift now. Curomo +9.3pp, Lavax -7.6pp, Rokcore +6.5pp, Sindarosa +5.5pp; Abyssor +1.1pp. Fewer 1v1 failures but 2v2 got four failures, so the weaker moth did not converge (2v2 is 8 seeds, noisy).

Verdict: NO-GO. `withSummons` stays OFF (default false). The retuned constants were reverted: MOTH_DAMAGE 20, MOTH_STEP_PX 4, MOTH_BLAST_PX 56 are kept. No SIM_VERSION bump, goldens or baselines untouched, no further retune. Flag-off behaviour is unchanged either way (the constants are read only by moth code).
