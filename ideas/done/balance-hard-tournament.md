---
status: done
added: 2026-12-10
priority: medium
---
# Balance tool: Hard-AI tournament (report only)

Parent: [mvc-dash-roll-cancel](../in-progress/mvc-dash-roll-cancel.md). `tools/sim/balance.ts` played the Arcade AI at Normal only, so the Hard-only super-jump AI never fired and its GO in [super-jump-ai-gentler-dark](super-jump-ai-gentler-dark.md) was vacuous.

Built: `--ai-level hard` (needs `--ruleset arcade --roster full`) with a new `ARCADE_HARD_PARAMS` (`ARCADE_FULL_PARAMS` plus `aiLevel` 5) and its own baseline `tests/fixtures/balance/arcade-hard-baseline.json`, recorded with the flags off. The pinned FULL/ARCADE/2V2/full-roster params and baselines are unchanged (tools only, no SIM_VERSION bump). Test: tests/repo/balance-hard-params.test.ts.

Use: flip `SUPER_JUMP_ENABLED` and `ARCADE_AI_SUPER_JUMP_ON` locally and run `pnpm balance:compare --ruleset arcade --roster full --ai-level hard`.
