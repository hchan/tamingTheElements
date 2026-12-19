---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# ABILITY-AUDIT.md claims check

Checked docs/ABILITY-AUDIT.md against src/core data. Ability names are already pinned by
tests/repo/ability-audit.test.ts. Hero rows (element, HP, speed), the cited pnpm commands, repo paths and idea files
all matched. One drift fixed: the per-race `ARCADE_RACE_NUMBERS` paragraph still listed the 2026-11-12 values; it now
lists the current values (SIM_VERSION 166) and keeps the audit-time numbers for the four heroes it named.

New test tests/repo/ability-audit-doc-claims.test.ts pins hero rows, the per-race paragraph, pnpm commands and paths
(it failed on the stale paragraph before the doc fix).
