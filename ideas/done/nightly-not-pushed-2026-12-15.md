---
slug: nightly-not-pushed-2026-12-15
status: done
added: 2026-12-15
priority: medium
---
# nightly:diagnose false NOT PUSHED after a later slot overwrites the push status

Evidence 2026-12-15: origin/main reflog `edff9c090 ... @{2026-12-15 02:53:30 -0700}: update by push`, yet the 05:00 slot rewrote
nightly-push-status.json with `pushed:false` (two reds, both SUPERSEDED by green 1631ca3, untestedLocal 49), so `nightly:diagnose` exited 20.
Fix: diagnose treats origin/main moving at or after the night's 02:00 slot as pushed (tools/ci/nightly-diagnose.ts, test in tests/repo/nightly-diagnose.test.ts).
