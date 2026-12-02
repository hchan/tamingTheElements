---
status: done
added: 2026-12-01
---

# pc-gate-notify: line for an unreadable gate status file

`readStored` returns a blank status when `pc-gate-status.json` is missing or unparsable, so `notice` returned null and the notification log (and the coordinator's Monitor) stayed silent. `emitUnreadableStatus` in `tools/ci/pc-gate-notify.ts` now writes one `RED unreadable status <file>: <error>` line per state change (marker `<log>.unreadable`), called from `emitNotices`. sim: no, size: S.
