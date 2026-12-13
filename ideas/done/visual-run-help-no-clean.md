---
status: done
added: 2026-12-13
priority: medium
---

# visual:capture --help deletes test-results

`pnpm visual:capture --help` removes `test-results/visual` and `test-results/visual-run` (`cleansOutput("capture")` is true) before passing `--help` to Playwright. From code reading, not run (it deletes files).

## Brief
- files: `tools/visual/run.ts`, `tools/visual/run-modes.ts`, `tests/repo/visual-run-args.test.ts`
- goal: `visualArgs` returns a help result for `--help`/`-h` in any position or a missing mode; `run.ts` prints usage and exits 0 before any `rmSync` or `spawnSync`.
- test: `visualArgs(["capture","--help"])` and `visualArgs(["--help"])` return the help result; a help request never reaches the clean step (split out a pure plan function or assert on the source).
- acceptance: help leaves `test-results/` untouched and starts no Playwright; normal capture runs still clean first.
- sim: no. size: S.
