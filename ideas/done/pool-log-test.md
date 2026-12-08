---
status: done
added: 2026-11-29
---

# Unit test for tools/ci/pool-log.ts

sim: no | size: small | blocked-by: none

tools/ci/pool-log.ts has no test that imports it (git grep finds none). Add tests/repo/pool-log.test.ts pinning its exported behaviour: read the file, cover each exported function's normal and edge cases, and mutate one branch to prove a test fails. No source change unless a bug is found (then record it in the report). Do not touch tools/ci/*.json.
