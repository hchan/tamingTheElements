---
status: done
added: 2026-11-29
---

# Nightly 23:00 submit stops when its precheck fails

sim: no | size: small | blocked-by: none

The 23:00 submit logs 'precheck gate:commit at <sha>: FAIL' yet still submits the full e2e run (Nov 28 and Nov 29). Submit nothing (or a fix job first) when the precheck fails; write the reason to nightly-push-status.json. Test in tests/repo with a fake precheck result.
