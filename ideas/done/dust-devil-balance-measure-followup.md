---
status: done
priority: medium
added: 2026-12-10
---
# Dust Devil balance measurement follow-up

Parent: ideas/done/cyclonius-dust-devil-balance-measure.md. Measurement only: flags stay dark (`DUST_DEVIL_ENABLED`, `ARCADE_AI_DEVIL_ON` both false), no SIM bump, no baseline re-record.

Done: `pnpm balance:compare --ruleset arcade --team-size 2 --seeds-2v2 N` (default 8, output unchanged by default; test tests/repo/balance-seeds-2v2-args.test.ts, which fails with the override logic reverted: "expected 8 to be 64").

Measurements (2026-12-10, both devil flags on locally, then reverted):
- Arcade 1v1 full roster, 16 seeds, on vs arcade-full baseline: max move cyclonius 54.9 -> 57.9 (+3.0pp); echo -1.4pp; all others within 0.6pp. Stalemates 2 -> 2, timeouts 0 -> 0.
- Arcade 2v2, 64 seeds, flags OFF vs the 8-seed baseline: moves up to zephra +5.4pp, quarrak -4.5pp, pax -4.1pp with no Devil involved. So 8-seed baseline noise is itself about 5pp, and the earlier Nykra +5.9pp at 8 seeds is not evidence by itself.
- Arcade 2v2, 64 seeds, flags ON vs flags OFF (the real comparison): cyclonius 42.7 -> 46.9 (+4.2pp), nykra 45.7 -> 48.6 (+2.9pp), kindrel +0.8, brazgor -1.2; every other hero within 1.0pp. Stalemates 0 -> 0, timeouts 0 -> 0. Style melee vs ranged 51.4% -> 51.2%.

Answer: Nykra's +5.9pp at 8 seeds was mostly noise; at 64 seeds the flag moves Nykra +2.9pp (unverified whether any of that is real; Nykra has no Devil link).

Verdict vs the 5pp gate: GO. Largest flag effect is Cyclonius +4.2pp (2v2) and +3.0pp (1v1), both under 5pp. Caveat: Cyclonius +4.2pp is close to the gate, and flipping needs a SIM_VERSION bump plus re-recorded goldens and baselines (baselines should then be re-recorded at 64 seeds for 2v2 or the gate will keep tripping on 8-seed noise). Flag stays dark in this change.
