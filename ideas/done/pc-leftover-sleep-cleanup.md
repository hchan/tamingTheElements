---
status: done
added: 2026-11-30
---

# PC unit lane: leftover `sleep` processes from the old wait-until leak

Measured on the PC (check:pc jobs raw-20261130-224911-unit-09f7ce and raw-20261130-225235-unit-bb22e0): before the `kill -- -pgid` fix in tools/ci/wait-until.sh, every run of the wait-until spec left a `sh -c "sleep 1xxxxx; :"` plus its `sleep` alive (ppid a long-lived reaper, up to 1 h 40 min old at the time). Each sleeps 100000-2200000 s, so they stay for days. Ask the coordinator to clear them once through the supported job path (a gate job running `pkill -f 'sleep [12][0-9]{5,6}$'`), and consider a unit-lane preflight that reports stray long sleeps.
