---
status: idea
added: 2026-12-12
priority: low
---

# e2e-runs-help-unknown-flag

Verified by scout 9 (read, and run where side-effect free).

- **Files:** tools/ci/e2e-runs.ts, tests/repo/e2e-runs.test.ts
- **Goal:** Same shape as pc-greens-help-unknown-flag: main(argv, cwd, io) (line about 156) only checks --n. --help/-h prints the existing usage (`e2e-runs.ts [--n 24] [--json]`) and returns 0; unknown flags return 2. Both checks go before the io.git rev-parse call.
- **Test:** e2e-runs.test.ts with the existing fake io and a git spy: main(['--help'], cwd, io) returns 0, main(['--bogus'], cwd, io) returns 2, io.git is never called.
- **Acceptance:** `pnpm e2e:runs --help` exits 0, `--x` exits 2; --n and --json unchanged; no src/core edits.
