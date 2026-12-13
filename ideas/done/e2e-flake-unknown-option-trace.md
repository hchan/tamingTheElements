---
status: done
added: 2026-12-13
sim: no
size: S
priority: low
---

# e2e-flake: one-line failure for an unknown option

`pnpm e2e:flake --bogus` passes the flag to Playwright, which rejects it; the tool then threw a stack trace from `loadReport`.
Unknown flags cannot be rejected up front, because `--grep` and other Playwright flags must pass through (`e2e-report.ts` emits
`--grep` stress commands). Instead `main` catches the missing report and prints one line (`noReportLine`: message, Playwright
status, signal) and exits 2; a `parseArgs` error also exits 2 with one line. Test: `tests/repo/e2e-flake-args.test.ts`.
