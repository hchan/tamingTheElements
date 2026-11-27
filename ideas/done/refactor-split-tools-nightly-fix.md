---
status: done
added: 2026-11-27
epic: [process-and-docs](../epics/process-and-docs.md)
---

# Refactor: split `tools/ci/nightly-fix.ts`

- Current size: 720 lines (wc -l, 2026-11-27); over the 500-line bar in `tests/repo/file-size.test.ts`.
- Goal: behaviour-preserving split, SOLID and small files (under 500 lines each), re-exporting from the original path so importers and npm scripts are unchanged.
- Risk: Low-medium (dev tool, not the sim); run its existing tests and one real invocation before and after.
- Done 2026-11-27: pure move; `nightly-fix.ts` is now 175 lines (CLI entry, `fix`, `report`, `main`, re-exports); `nightly-fix-types.ts` 34, `nightly-fix-state.ts` 83, `nightly-fix-loop.ts` 460 (`fixInner`). Not run live; `tests/repo/nightly*` pass.
