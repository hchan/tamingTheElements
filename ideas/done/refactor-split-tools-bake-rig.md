---
status: done
added: 2026-11-27
epic: [process-and-docs](../epics/process-and-docs.md)
---

# Refactor: split `tools/assets/bake-rig.ts`

- Current size: 1177 lines (wc -l, 2026-11-27); over the 500-line bar in `tests/repo/file-size.test.ts`.
- Goal: behaviour-preserving split, SOLID and small files (under 500 lines each), re-exporting from the original path so importers and npm scripts are unchanged.
- Risk: Low-medium (dev tool, not the sim); run its existing tests and one real invocation before and after.
- Done 2026-11-27 (pure move, no logic change): `bake-rig.ts` is now the entry, 218 lines, with the same CLI and exports (`BAKE_DIRS`, `BAKE_VERSION`, `CHANNELS`, `LIGHT_CHANNELS`, `LOCK_NAME`, `MAX_FRAME`, `MAX_SUB`, `RIGS_DIR`, the rig types, `sinQ16`, `parseRig`, `sampOf`, `subWeights`, `bakeRigs`, `staleFiles`, `runBake`). New files, none importing back from `bake-rig.ts`: `bake-rig-types.ts` 128, `bake-rig-math.ts` 46, `bake-rig-schema.ts` 155, `bake-rig-resolve.ts` 168, `bake-rig-render.ts` 59, `bake-rig-sub.ts` 66, `bake-rig-smooth.ts` 368. Checked: `pnpm assets:bake --check` byte-identical before and after (24 rigs, 3549 files), `tests/repo/bake-rig.test.ts` 64 passed.
