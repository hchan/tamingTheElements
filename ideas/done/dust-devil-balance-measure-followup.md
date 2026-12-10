---
status: done
priority: medium
added: 2026-12-10
---
# Dust Devil balance measurement follow-up

Parent: ideas/done/cyclonius-dust-devil-balance-measure.md. Measurement only: flags stay dark (`DUST_DEVIL_ENABLED`, `ARCADE_AI_DEVIL_ON` both false), no SIM bump, no baseline re-record.

Done: `pnpm balance:compare --ruleset arcade --team-size 2 --seeds-2v2 N` (default 8, output unchanged by default; test tests/repo/balance-seeds-2v2-args.test.ts, which fails with the override logic reverted: "expected 8 to be 64").

Measurements (2026-12-10, both devil flags on locally, then reverted):
- Arcade 1v1 full roster, 16 seeds, vs arcade-full baseline: max move cyclonius 54.9 -> 57.9 (+3.0pp); next largest echo -1.4pp, wispera +0.5pp, all others within 0.6pp. Stalemates 2 -> 2, timeouts 0 -> 0. All inside the 5pp gate.
- Arcade 2v2, 64 seeds, flags on vs off: PENDING at commit time (runs were still going under load 27 after about 2 h; each is about 8x the old 8-seed run). Files: `.scratch/off-2v2-64.json`, `.scratch/on-2v2-64.json` in the builder worktree.

Verdict so far: 1v1 GO (+3.0pp, under 5pp). 2v2 verdict (was Nykra +5.9pp at 8 seeds noise?) not yet decided; keep NO-GO for the flip until the 64-seed on/off numbers are recorded here.
