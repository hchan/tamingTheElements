---
status: done
added: 2026-12-01
source: scout-c4-refill3
---

# Long gate: a corrupt status file read as "missing"

`readStatus` in tools/ci/long-gate-verdict.ts turned unparseable JSON into undefined, the same as a missing file, so `enforced` in long-gate-status.ts gave a warning skip with fail=false: a torn long-gate-status.json looked like a soft skip, never red. Verified against the code on 2026-12-01 (claim true).

Fix: `readStatus(path)` reports `corrupt` (parse error) separately; `verdict` returns level error, fail true, naming long-gate-status.json. A missing file keeps its warning skip. Test in tests/repo/long-gate-verdict.test.ts.
