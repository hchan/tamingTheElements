---
status: idea
added: 2026-12-02
---
# check:pc misses non-ASCII file paths (git core.quotePath)

## Problem
`changedFiles` in tools/ci/check-pc.ts reads `git diff --name-only` and `git ls-files --others` output as plain lines. With git's default `core.quotePath=true`, a path with non-ASCII characters comes back as a quoted, escaped string (`"caf\303\251.ts"`), which does not exist on disk, so `buildCheckCommand` drops it and the PC check skips that file's lint and related tests (silent red). Pinned by an `it.fails` tagged `KNOWN-BUG:check-pc-quotepath` in tests/repo/check-pc-changed-files.test.ts.

## Proposed fix
Pass `-c core.quotePath=false` (or use `-z` and split on NUL) in `gitLines`; then flip the `it.fails` to `it`. Check the other tools/ci callers of `git diff --name-only` for the same pattern.

## Test
The existing pinned case turns green when the fix lands.
