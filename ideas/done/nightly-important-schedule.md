---
status: done
added: 2026-12-01
---

# Nightly runs the important tier, weekly rest

The 23:00 nightly job (`dev.tte.nightly-e2e-submit`) now passes `--tier important`. A new job `dev.tte.nightly-e2e-weekly-rest` submits `--tier rest` on Sunday at 10:00 (03:00 collides with the 02:00 collect retries until 04:30 and the 05:00 diagnose slot). Jobs gained optional `args` and `weekday` fields; the plist template renders them. Tests: `tests/repo/nightly-tier-schedule.test.ts`. Docs: TESTING.md, OPTIMISTIC-CI.md cadence.

Install after merge: `corepack pnpm nightly:install`.
