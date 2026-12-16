---
status: done
added: 2026-12-15
priority: high
---
# RED: builder-result-missing-gate-log expects one stderr line, builder:result now prints the --failing-first warning

tests/repo/builder-result-missing-gate-log.test.ts "--gate skipped: gate log omitted, none or missing gives no warning and exit 0" asserted stderr was exactly the guard-skipped notice. Merge c91181d5d added the `--failing-first` MISSING warning to tools/ci/builder-result.ts, so the omitted flag adds a second line.

Fix: the test's skipped invocations pass `--failing-first n/a "gate-log test"`. The feature is untouched; builder-result-failing-first.test.ts stays green. Other builder-result tests were run together: only this one failed.
