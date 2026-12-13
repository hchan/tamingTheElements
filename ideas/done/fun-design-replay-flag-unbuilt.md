---
status: done
added: 2026-12-13
priority: low
---

# FUN-DESIGN cites an unbuilt `fun:report --replay` flag

docs/FUN-DESIGN.md said `pnpm fun:report --replay <file>` re-simulates a playtest replay, but `tools/sim/fun-report.ts` parseArgs has no
`replay` option (it prints Unknown option). Reworded both mentions to say the flag is not built yet and to use `pnpm replay:verify <file>`
meanwhile. `tests/repo/docs-fun-report-flags.test.ts` pins that every `pnpm fun:report --flag` in the doc is a real option. Building the flag is not done.
