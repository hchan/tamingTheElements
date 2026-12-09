---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# no-tmpdir-guard-scope

tests/repo/no-tmpdir-in-tests.test.ts scans only the top level of tests/repo. Walk src, tools and tests recursively; planted-fixture test; fix real violations.
