---
status: done
priority: high
added: 2026-12-14
---

# red-reverify-run: refuse unknown flags, guard result read

## Problem

The CLI used a.includes() so `--dryrun`/`--help` ran the real job; a truncated e2e-result.json threw out of reverify().

## Proposed fix

Strict parseReverifyArgs (usage, exit 2 before realDeps); readResult throw treated as no result (not-run row, status, exit 1).

## Test

tests/repo/red-reverify-run.test.ts.
