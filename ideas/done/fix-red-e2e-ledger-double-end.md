---
status: done
added: 2026-12-01
---

# nightly-e2e-run-ledger test red: ledger showed start,end,end

Cause: `collect` in tools/ci/nightly-e2e.ts wrote the e2e end row twice into runs.jsonl: once by `e2eEnd` and once by the
`upsert` mirror in tools/ci/pc-run-ledger.ts (`mirrorRun`). Not shared state between test files (the test uses its own
mkdtemp dir under .scratch). Fixed on main by 4e57e1a76 (`noMirror` option; `e2eEnd` owns the end row). Verified: with the
`{ noMirror: true }` argument removed the test fails with the extra `end`; with main as is, repeated runs (6x, together with all
`*ledger*` tests) are green. The PC gate:fast runs that were red today ran before that commit landed.
