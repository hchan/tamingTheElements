---
status: done
added: 2026-11-27
epic: [process-and-docs](../epics/process-and-docs.md)
---

# Refactor: split `tools/ci/nightly-fix-logic.ts`

- Current size: 665 lines (wc -l, 2026-11-27); over the 500-line bar in `tests/repo/file-size.test.ts`.
- Goal: behaviour-preserving split, SOLID and small files (under 500 lines each), re-exporting from the original path so importers and npm scripts are unchanged.
- Risk: Low-medium (dev tool, not the sim); run its existing tests and one real invocation before and after.
- Done 2026-11-27: pure move; `nightly-fix-logic.ts` is now 10 lines (`export *` barrel); `nightly-fix-logic-types.ts` 60, `-paths.ts` 62, `-schedule.ts` 82, `-judge.ts` 144, `-claude.ts` 133, `-land.ts` 139, `-report.ts` 76. Extra exports `sameSpec`/`sameRef` (were file-private). `tests/repo/nightly*` pass.
