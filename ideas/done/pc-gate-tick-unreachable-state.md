---
status: done
added: 2026-11-30
---
# pc:gate tick records an unreachable cancel as "cancelled, not-run"

Observed 2026-11-30 04:3x: `pnpm pc:gate tick` printed "cancel failed (PC unreachable (ssh failed))" and then "pending older than 60 min: cancelled, recorded not-run". The pending job may still exist on the PC.

- Record a cancel that failed with PC unreachable as state `unreachable` (distinct from `not-run`, no notRunStreak bump); `pc:gate status` shows "PC unreachable since HH:MM, last job <id> unknown".
- `pc:gate status` prints the last probe result (PC up/down) on its first line when state is pending/stale.
- Pure functions and tests in tests/repo; tests never contact the PC.
