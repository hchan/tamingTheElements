---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---
# boss-probe strict args

tools/sim/boss-probe.ts parsed `[seeds] [voidHpPm]` with raw `Number(...)`. Now strict via parseIntArg; pure `parseBossArgs` exported, main guarded; test tests/repo/boss-probe-args.test.ts.
