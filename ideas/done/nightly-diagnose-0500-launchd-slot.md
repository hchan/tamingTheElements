---
status: done
added: 2026-11-30
---
# 05:00 launchd slot for nightly:diagnose

The 05:00 missed-push check (MISSED_PUSH_CHECK_HOUR = 5) has no launchd slot, so nobody runs it. Add a plist template that runs `pnpm nightly:diagnose` at 05:00 and logs its result to the notification log. Code and tests only; not installed by the agent.

## Progress

- DONE slice: slot script tools/ci/nightly-diagnose-slot.ts and a 05:00 JOBS entry (not installed).
- Note: `nightly:diagnose` and MISSED_PUSH_CHECK_HOUR were not on main when this was built; the slot logs "diagnose failed or unavailable" until that script lands.
