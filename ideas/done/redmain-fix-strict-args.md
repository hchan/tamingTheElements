---
status: done
priority: medium
added: 2026-12-14
---

# redmain-fix: refuse unknown flags

## Problem

`args.find(a => !a.startsWith('--')) ?? 'tick'` made a flags-only typo (`--dryrun`, `--help`) a real tick with dryRun false.

## Proposed fix

Exported pure `parseRedmainArgs`; no args = tick, bare `--` and `--dry-run` accepted, anything else prints the usage line and exits 2 before `realDeps()`.

## Test

tests/repo/redmain-fix.test.ts, `parseRedmainArgs` block.
