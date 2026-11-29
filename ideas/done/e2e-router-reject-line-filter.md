---
status: done
added: 2026-11-29
sim: no
size: S
---

# e2e router rejects single-test :LINE filters

`pnpm e2e -- tests/e2e/foo.spec.ts:123` is not understood by the router's test counting, so it plans a full lane and then exits 89. Reject a `:LINE` suffix up front with a clear message and exit code (suggest `-g <title>` or the whole spec file) before any PC or Mac work starts. Test: the router argument parser given `x.spec.ts:12` exits non-zero with that message and runs nothing. Code: `tools/ci/e2e-route.ts`.

Done: e9fc47e33
