---
status: done
added: 2026-12-01
sim: no
size: S
---
# nightly:diagnose: a corrupt status file alone is red

A corrupt nightly-{fix,push}-status.json on its own still gives exit 0 when the missed-push condition is not met (before 05:00, origin moved). A silent unreadable status is a red: exit 22 (unavailable, state unknown) with one `RED nightly:diagnose: status unreadable <file>: <error>` stderr line per file, regardless of the clock. Files: tools/ci/nightly-diagnose.ts, tests/repo/nightly-diagnose.test.ts.
