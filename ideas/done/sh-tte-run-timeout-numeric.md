---
status: done
added: 2026-12-13
priority: low
---

# tte-run.sh validates --timeout

`--timeout abc` made the watchdog's `sleep` fail at once, so the marker was created and the command TERM-killed (false exit 124). A missing value
for `--label`/`--timeout` looped forever. Now the timeout must match `^[0-9]+$` and be above 0, and a missing value exits 2 with usage, before any
beat file is written. Test: tests/repo/tte-run.test.ts.
