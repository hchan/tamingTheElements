---
status: done
added: 2026-12-01
---

# builder:result crashes on a missing --gate-log

Cause: `tools/ci/builder-result.ts` `main()` called `readFileSync(logPath)` unguarded, so a gate log path that does not exist (gate skipped, log in another dir) threw ENOENT and no result file was written.

Fix: `readGateLog` catches the read error, prints one `warning: gate log missing or unreadable: <path>` line and treats the log as empty; the result is still written and the exit code is unchanged. Test: tests/repo/builder-result-missing-gate-log.test.ts.
