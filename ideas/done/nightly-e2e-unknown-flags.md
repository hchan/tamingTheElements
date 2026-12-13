---
status: done
added: 2026-12-13
---

# nightly-e2e rejects unknown flags

`main()` in tools/ci/nightly-e2e.ts only parsed `--tier`, so `nightly:submit --dry-run` started a real full PC run. Now any flag other than
`--tier` (or `--tier=X`) and any extra argument exits 2 with a one-line usage, for submit, submit-retry, collect and status.
Test: tests/repo/nightly-e2e-args.test.ts (fake deps, nothing runs).
