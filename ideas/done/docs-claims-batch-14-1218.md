---
status: done
added: 2026-12-18
priority: low
---

# Docs claims batch 14

`tests/repo/docs-claims-batch-14-1218.test.ts` pins claims in README.md (script table, quickstart, structure table, Node pin, menu words, deploy cadence), ideas/README.md (script, vocabulary, epic links), docs/ARCHITECTURE.md (sim state layout constants, field lists, arenas, fixed-step driver limits) and docs/PARITY.md (row counts, U15, V05, R7-R9, sign-off) not covered by architecture-docs-claims or root-docs-claims.

## Drift found (real value pinned, docs untouched)

- ARCHITECTURE says ability slots are 0 primary, 1 secondary, 2 Capture; `ABILITY_SLOTS` is 4 (`ABIL_STRIDE` 8).
- PARITY V05 title says "1280x720 arena"; the sim play field is `DEFAULT_ARENA` 1280x620 (y 100..720).
