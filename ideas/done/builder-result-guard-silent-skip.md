---
status: done
added: 2026-12-13
priority: low
---

# builder-result srcTests guard skipped silently

`checkSrcTestsInBranch` in tools/ci/builder-result.ts swallowed a torn tools/ci/e2e-durations.json or a failed `git diff main...HEAD` with
`catch { return []; }`, so the stale-srcTests guard turned off and the builder reported clean. It now prints one stderr line
`guard skipped: <what> unreadable` and stays non-blocking (exit code unchanged). Test: tests/repo/builder-result-guard-silent-skip.test.ts.
