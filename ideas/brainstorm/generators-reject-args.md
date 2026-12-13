---
status: idea
added: 2026-12-13
priority: low
---

# gen-design-tables, gen-luts and build-assets ignore their arguments

These scripts never read argv, so `--help`, `-h` or a typo runs them: `docs:gen` rewrites GAME-DESIGN.md, `gen-luts` rewrites `src/core/math/lut.generated.ts`, `assets:build` copies files. From code reading. Output of a no-argument run must stay byte-identical.

## Brief
- files: `tools/gen/gen-design-tables.ts`, `tools/gen/gen-luts.ts`, `tools/assets/build-assets.ts`, optionally a shared helper beside `parseCheckOnlyArgs` (used by pack-sheets and bake-rig)
- goal: `--help` prints usage and exits 0; any other argument prints usage and exits 2; either way nothing is written.
- test: in tests/repo, run each entry point with `--help` and `--bogus` (or an exported `main(argv)`); check exit code and that target files are unchanged. Fails first.
- acceptance: no-argument behaviour unchanged (git diff of generated files empty); any other argument rejected before any write.
- sim: no (arg handling only; generated LUT output must not change). size: S.
