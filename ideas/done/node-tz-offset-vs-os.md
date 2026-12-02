---
status: done
added: 2026-12-01
---
# Node local time is 1 h behind macOS: PC-gate nightly window ends at 08:00

Evidence 2026-12-01: `uptime` printed 07:09 while `node -e 'new Date().getHours()'` printed 6 (TZ unset, Intl zone America/Vancouver). OS tz data has Vancouver at UTC-7; Node's bundled ICU says UTC-8. `inNightlyWindow` (tools/ci/pc-gate-logic.ts) uses `Date#getHours`, so `pc:gate tick` skipped "nightly window 22:30-07:00" until 08:00 OS time, while launchd jobs use OS time.

Fix idea: take local minutes from one source shared with launchd (e.g. `date +%H%M` once per tick, injected as `now`), or update Node/ICU; test with a pinned clock. Check other `getHours()` users in tools/ci (quiet hours, nightly slots) for the same drift.

## Progress

slice 1 done: redmain-fix-logic, pc-channel-overdue; open: pc-gate-logic, nightly-diagnose, nightly-fix-*, nightly-sim
slice 2 done: pc-gate-logic (inNightlyWindow, hourStart, unreachable label via injected localOffsetMin); open: nightly-diagnose, nightly-fix-*, nightly-sim, nightly-push (frozen until after the 02:00 run)
slice 3 done: nightly-diagnose (nightKey, slotOf, statusNight, missed-push check via injected localOffsetMin); open: nightly-fix-*, nightly-sim, nightly-push
slice 4 done: nightly-fix-* (deadlineFor, deadlineReached, canStart*, capTimeout, retryAllowed, localDay, hhmm via injected localOffsetMin on FixDeps/LandDeps, realDeps uses osOffsetMin) and nightly-sim schedule; open: nightly-push (frozen until after the 02:00 run; its deadlineFor/capTimeout/deadlineReached calls still use offset 0), nightly-lock (deadlineFor default 0), redmain-fix (localDay/canStartRound/capTimeout default 0)
slice 5 done: nightly-lock (LockFacts.localOffsetMin -> deadlineFor; callers nightly-diagnose lockHeld, acquireLock, redmain nightlyLockHeld pass it) and redmain-fix (localDay, canStartRound, capTimeout use osOffsetMin of the injected localMinutes); open: only nightly-push (frozen until after the 02:00 run; its deadlineFor/capTimeout/deadlineReached calls still use offset 0)
slice 6 done: e2e-red-queue (inQuietHours/decide take localOffsetMin; CLI run passes osOffsetMin) and nightly-precheck-retry (RetryInput.localOffsetMin, default 0); open: nightly-push (frozen until after the 02:00 run), nightly-e2e.ts submitRetry must pass localOffsetMin to decidePrecheckRetry (held by another builder, still offset 0), and remaining getHours callers outside these slices: e2e-runs, run-ledger-verify, pc-greens, slo-logic (not yet reviewed)
