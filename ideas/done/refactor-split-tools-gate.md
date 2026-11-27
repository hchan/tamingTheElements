---
status: done
added: 2026-11-27
epic: [process-and-docs](../epics/process-and-docs.md)
---

# Refactor: split `tools/ci/gate.ts`

- Current size: 602 lines (wc -l, 2026-11-27); over the 500-line bar in `tests/repo/file-size.test.ts`.
- Goal: behaviour-preserving split, SOLID and small files (under 500 lines each), re-exporting from the original path so importers and npm scripts are unchanged.
- Risk: Low-medium (dev tool, not the sim); run its existing tests and one real invocation before and after.
- Done 2026-11-27 (pure move, no logic change): `tools/ci/gate.ts` is now 276 lines (entry, re-exports, `runCommit`, `runPush`, `main`); `gate-pure.ts` 154, `gate-git.ts` 89, `gate-steps.ts` 91. Verified: `tests/repo/gate.test.ts`, typecheck, `gate:fast`.
