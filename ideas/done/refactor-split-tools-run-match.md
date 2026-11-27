---
status: done
added: 2026-11-27
epic: [process-and-docs](../epics/process-and-docs.md)
---

# Refactor: split `tools/sim/run-match.ts`

- Current size: 825 lines (wc -l, 2026-11-27); over the 500-line bar in `tests/repo/file-size.test.ts`.
- Goal: behaviour-preserving split, SOLID and small files (under 500 lines each), re-exporting from the original path so importers and npm scripts are unchanged.
- Risk: Low-medium (dev tool, not the sim); run its existing tests and one real invocation before and after.
- Done 2026-11-27: pure move; `run-match.ts` is now 160 lines (CLI, formatting, `export *` re-exports); `run-match-types.ts` 109, `run-match-agents.ts` 230, `run-match-sim.ts` 153, `run-match-tournament.ts` 227. `sim:match` output identical before and after (classic 1v1, arcade 2v2, tournament with --style).
