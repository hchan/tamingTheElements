---
status: brainstorm
added: 2026-11-29
---

# Nightly log shows why the fix job's claude call failed

sim: no | size: small | blocked-by: none

When nightly:fix runs claude and it exits non-zero, tools/ci nightly-fix code logs only 'claude failed (exit 1)'. Log a redacted first line of stderr (no secrets) and the auth probe result so the cause (auth, quota, missing binary) is visible in ~/Library/Logs/dev.tte.nightly-e2e-collect.log. Test: a fake claude that exits 1 with a message; the message appears and a fake secret does not.
