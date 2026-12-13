---
status: done
added: 2026-12-13
priority: high
---

# git --git-common-dir result unchecked in the nightly push path

push-slot, nightly-diagnose-slot, nightly-fix and redmain-fix ran `rev-parse --git-common-dir` and used `.stdout.trim()` without checking the
result. A failing git gave '' and a relative `tte-gate` status dir, so a broken git looked like "nothing pending". Now `tools/ci/git-common-dir.ts`
checks status and spawn error and exits 22 (unknown). The redmain nightly-lock read treats only ENOENT as free; any other error means held.
Test: `tests/repo/git-common-dir-checked.test.ts`.
