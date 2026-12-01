---
status: done
added: 2026-12-01
sim: no
size: S
---

# Nightly push writes a note when the gate red is flaky or out of range

Problem: nightly-push-blocked-by-gate-freeze writes no note when the gate red is flaky or outside the push range, so the night status has no reason line for why the push was not blocked.
Proposed change: in tools/ci/nightly-push.ts write a one-line note (red class, frozen sha, "not blocking") to the status file in those two cases.
Test: nightly-push status for a flaky red, and for an out-of-range red, contains the note.
