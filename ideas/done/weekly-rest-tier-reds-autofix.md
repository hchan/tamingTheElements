---
status: done
added: 2026-12-01
---

# Weekly rest-tier e2e reds are not collected or fixed

Why: the weekly rest-tier e2e job (dev.tte.nightly-e2e-weekly-rest, Sunday 10:00) has no collect-and-fix step, so its reds are not filed or fixed. This is a detection gap.

Decide: how its reds are collected, how they are recorded (tools/ci/known-red.json and/or nightly-status), and how it alarms when a run produces no status (a silent check is a red).

Files: the weekly-rest launchd job and its collect script under tools/ci, nightly:diagnose / slo:check, tests/repo for the job wiring.

Acceptance: a test that a weekly rest run with reds writes a status that the diagnose step reports, and that a missing status raises an alarm.

Size: S.
