---
status: done
priority: high
added: 2026-12-14
---

# push-deadline: refuse unknown args

## Problem

tools/ci/push-deadline.ts ran its tick for any argv, so a mistyped flag in a plist or by hand still fetched, re-verified and could push.

## Proposed fix

`deadlineArgsError(argv)` allows exactly `tick` (optional leading `--`); `main()` prints the usage and returns 2 before any wiring.

## Test

tests/repo/push-deadline.test.ts: unknown flags, extra args and an empty argv return the usage error; `tick` and `-- tick` pass.
