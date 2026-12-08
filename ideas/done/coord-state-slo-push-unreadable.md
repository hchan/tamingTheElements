---
status: done
added: 2026-12-01
source: scout c4 refill6
sim: no
size: S
---
# coord:show hides corrupt slo / push / fix status files

In tools/ci/coord-state.ts, `sloText` shows a corrupt slo-status.json as "no slo status", and `rawNightlyLine` treats a corrupt nightly-push-status.json / nightly-fix-status.json as missing. A corrupt file must read `UNREADABLE: <msg> (<file>)` like the other readers; a missing file stays missing.
