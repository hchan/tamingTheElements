---
status: done
added: 2026-12-12
priority: low
---

# pc-greens-help-unknown-flag

Verified by scout 9 (read, and run where side-effect free).

- **Files:** tools/ci/pc-greens.ts, tests/repo/pc-greens.test.ts
- **Goal:** main(argv) (line about 147) only checks --n, so --help and any unknown flag run the full report. --help/-h prints the existing usage (`pc-greens.ts [--n 24] [--json] [--all] [--greens-only]`) and returns 0; any argument outside --n, its value, --json, --all, --greens-only prints usage on stderr and returns 2, before commonDir or any git or ledger read.
- **Test:** pc-greens.test.ts: main(['--help'], tmpCwd) returns 0 with usage on stdout; main(['--bogus'], tmpCwd) returns 2.
- **Acceptance:** `pnpm pc:greens --help` exits 0, `--nope` exits 2; existing flags still work; no src/core edits.
