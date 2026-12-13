---
status: done
added: 2026-12-13
priority: low
---

# e2e-slowest rejects unknown flags and a bad --top

`tools/ci/e2e-slowest.ts` main ignored typos such as `--tpo 5` and fell back to 15 for a bad `--top`. It now exits 2 with a stderr message (`unknown flag ...`, `--top needs a positive integer`); `-h`/`--help` prints usage and exits 0. The missing `--from` file exit 2 was already done (ideas/done/e2e-slowest-missing-file-exit-2.md). Test: tests/repo/e2e-slowest.test.ts.
