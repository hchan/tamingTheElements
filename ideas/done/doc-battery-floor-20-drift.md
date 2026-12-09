---
status: done
added: 2026-12-01
source: scout c4 refill8b
sim: no
size: S
---

# Docs say battery floor 10 % off AC, code says 20 % on any power

`.claude/rules/coordinator-loop.md` (rule 3 and rule 8) and `docs/OPTIMISTIC-CI.md` (pool launch rule) say "under 10 %", but `tools/ci/pool-battery.ts` (`BATTERY_FLOOR_PCT`) stops launches at or below 20 % even on AC. Fix the docs and pin them with a tests/repo test importing the constant.
