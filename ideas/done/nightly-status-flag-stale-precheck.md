---
status: done
added: 2026-11-30
size: S
---

# nightly:status: flag a stale precheck

Goal: a red precheck for an old sha misleads; nightly:status should say when it no longer applies.
Files: the nightly:status tool in tools/ci/ (`git grep -n nightly:status package.json`) and its test.
Print the precheck sha beside the current main sha; if they differ, rerun only the named failing test files on main (cheap) and mark the precheck STALE when they pass.
Test: unit test with an injected runner: passing rerun gives STALE, failing rerun keeps RED; fails before.
Acceptance: output shows both shas and the STALE marker in the stale case.
