---
status: done
added: 2026-12-01
---
# slo-t2-tick-show

T2 of the SLO plan (.scratch/plan-gate-miss.md): `coord:tick` runs `slo:check --diagnose-exit <code>` after diagnose (summary line 2 shows `SLO ok|warn|BREACH n`, one ACTION line per unacked finding); `coord:show` has an `== slo ==` section; `pc-gate-stale` prints an ACTION line for a pending job over one slot (uses `pendingSince`); `pc-channel-overdue` keys on the oldest main commit newer than the last gate record.
