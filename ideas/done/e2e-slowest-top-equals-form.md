---
status: done
added: 2026-12-13
priority: medium
---

# e2e-slowest: accept `--top=N`

`parseTop` in `tools/ci/e2e-slowest.ts` used `argv.indexOf('--top')`, so `--top=5` was silently ignored (15 rows shown) while `--from=p` worked.
Fixed by using `intFlagValue(argv, '--top')` from `tools/ci/flag-arg.ts`; bad values (abc, 0, 1e1, 0x5, missing) still fall back to 15.
Test: `tests/repo/e2e-slowest.test.ts`.
