---
status: done
added: 2026-12-01
---

# pc-gate: a corrupt status file must not read as "never run"

sim: no, size: S

files: tools/ci/pc-gate.ts, tests/repo/pc-gate-status-corrupt.test.ts

goal: `readStored` returned a blank status for an unparsable `pc-gate-status.json`, so a corrupt file looked like a gate that never ran. A missing file stays blank; an existing but unparsable one is flagged `unreadable`, and `status` and `tick` print a RED line naming the file.

test: garbage in the status file in a temp dir; status/tick report UNREADABLE, not "never run".

acceptance: tests/repo/pc-gate-status-corrupt.test.ts passes and fails on main's pc-gate.ts.
