---
status: done
added: 2026-12-13
priority: medium
---

# always5-metrics: unknown subcommand exits 2

`tools/ci/always5-metrics.ts` main only handled `sample` and `launch`; any other argv (a typo such as `sampel`) fell through to the report and exited 0.

Shipped: any argv[0] that is not `sample`, `launch`, `--help`/`-h` or absent writes `unknown subcommand` plus a usage line to stderr and returns 2; `--help` prints usage and exits 0; no argument still prints the report. Tests in `tests/repo/always5-metrics.test.ts`.
