---
status: done
added: 2026-11-27
epic: [process-and-docs](../epics/process-and-docs.md)
---

# Refactor: split `tools/ci/e2e-route.ts`

- Current size: 689 lines (wc -l, 2026-11-27); over the 500-line bar in `tests/repo/file-size.test.ts`.
- Goal: behaviour-preserving split, SOLID and small files (under 500 lines each), re-exporting from the original path so importers and npm scripts are unchanged.
- Risk: Low-medium (dev tool, not the sim); run its existing tests and one real invocation before and after.
- Done 2026-11-27 (pure move, no logic change): `tools/ci/e2e-route.ts` is now 269 lines (entry, re-exports, `runLocal`, decide loop, `main`); `e2e-route-args.ts` 82, `e2e-route-lanes.ts` 53, `e2e-route-remote.ts` 317. Verified: `tests/repo/e2e-route.test.ts`, typecheck, `gate:fast`.
