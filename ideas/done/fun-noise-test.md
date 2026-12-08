---
status: done
added: 2026-11-29
---

# Unit test for tools/ci/fun-noise.ts

sim: no | size: small | blocked-by: none

tools/ci/fun-noise.ts has no test that imports it (git grep finds none). Add tests/repo/fun-noise.test.ts pinning its exported behaviour: read the file, cover each exported function's normal and edge cases, and mutate one branch to prove a test fails. No source change unless a bug is found (then record it in the report). Do not touch tools/ci/*.json.
