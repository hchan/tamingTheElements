---
status: done
added: 2026-12-20
priority: high
class: process
---
# PC e2e jobs trace on first retry only (e2e-30min-t2-trace-retry-1220)

tools/ci/pc-job.ts forced `--trace=retain-on-failure` on every direct PC Playwright job, overriding the config's `on-first-retry`,
so every attempt recorded traces on the CPU-bound PC (estimated 3-6 min of the important tier).

## Outcome

Direct jobs now pass `--trace=on-first-retry` (a retried test keeps its trace); a command with `--repeat-each` (flake hunt) keeps
`retain-on-failure`. Test: `tests/repo/pc-job.test.ts` ("adds trace, reporter, output and workers only for a direct playwright run").
