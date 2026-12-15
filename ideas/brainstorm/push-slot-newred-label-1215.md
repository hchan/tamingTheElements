---
status: brainstorm
priority: medium
sim: no
added: 2026-12-15
---

# Push slot logs the wrong sha next to "new-red"

Found by nightly check A, 2026-12-14 23:00 slot. `dev.tte.nightly-push-2300.log` says `new-red run at 879146e: not pushed`, but 879146e was submitted
to the PC 14 s earlier and is still pending (`nightly:status`: pending, not red). In `attempt23` (tools/ci/push-slot.ts) `fail()` records the PICK sha
(tonight's candidate), while the `new-red` verdict comes from the previous nightly record (the b6284cd run: 7 flaky reds, 2 recorded in
known-red.json, 5 fixed on main but unproven, so still "unrecorded"). The slot did run and the full e2e was submitted; only the label misleads, and
the log reads as if the new run had already failed.

Cause of the not-pushed night itself: the b6284cd run's five fixed-but-unrecorded reds, cleared only by a repeat-run proof
(ideas/brainstorm/nightly-flaky-reds-1215.md) or a reverify at 02:00.

Fix: `record`/`fail` in push-slot.ts should name the sha of the run that produced the verdict (`st.sha`), and show `pending` for a pending record.
Test: a tests/repo case that drives `attempt23` with a new-red status at sha A and a pick at sha B and expects the log line to name A.
