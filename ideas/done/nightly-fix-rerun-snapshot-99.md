---
status: done
priority: medium
added: 2026-12-08
sim: no
size: S
---
# Nightly fixer: a staged fix re-run must not end in router exit 99

The re-run in tools/ci/nightly-fix-attempt.ts runs on a staged, uncommitted diff, so the PC tests a snapshot whose tree differs from HEAD and the router (shaGate) turns a green into exit 99; stopsLoop then stops the loop. Fix: temporary commit before the re-run, soft reset after.
