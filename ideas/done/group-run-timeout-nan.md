---
status: done
added: 2026-12-13
priority: medium
---

# group-run.ts: non-numeric timeout kills the child at once

`tools/ci/group-run.ts` passed `Number(timeout)` straight to `setTimeout`. A non-numeric value gives NaN, which fires after about 1 ms and
killed the child immediately. The script now requires `/^[1-9]\d*$/` and otherwise emits its usage JSON error with code 2 and runs nothing.
Test: `tests/repo/group-run-timeout-args.test.ts`.
