---
status: done
added: 2026-11-28
---

# Repeat NOT PUSHED cause files an idea automatically

If push-alarm sees the same blocker text two nights in a row, or the alarm persists after a fix merged, have the hook tell the coordinator to file
`ideas/brainstorm/process-<cause>.md` with the measured facts and give it the first free builder.

Shipped: push-alarm.mjs remembers the last blocker (tte-gate/push-alarm-seen.json) and appends a REPEAT order to file ideas/brainstorm/process-<cause>.md when it recurs a night later (tests/repo/push-alarm-hook.test.ts).
