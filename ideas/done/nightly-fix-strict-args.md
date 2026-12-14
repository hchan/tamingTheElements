---
status: done
priority: low
added: 2026-12-14
---

# nightly-fix: refuse unknown commands and flags

## Problem

`main()` took the first non-`--` argument as the command and only looked for --dry-run and --resume-night, so `--help`, `--dryrun` or `run --dry_run` reached the real fix loop (claude, landing fixes, pushing).

## Proposed fix

`argsValid` in tools/ci/nightly-fix.ts accepts only the commands run, collect-and-fix and report, the flags --dry-run and --resume-night, and a bare `--`. Anything else prints the usage line and returns 2 before any lock or status write. The CLI entry checks it before realDeps and the exit guard.

## Test

tests/repo/nightly-fix-unknown-flag.test.ts.
