---
status: in-progress
added: 2026-12-02
---
# builder-result: stale "worktree clean" line

## Problem

`tools/ci/builder-result.ts:136-143` (main) records `sha` from `git rev-parse HEAD` and `worktree clean` from
`git status --porcelain` once, at write time. Twice on 2026-12-02 a builder ran `builder:result` and then changed the
tree (reverted a file, or committed), so the stored `worktree clean: no` (or the sha) no longer matched the worktree.
Nothing can tell: `parseBuilderResult` (line ~66) is the only parser and has no caller outside tests. The one reader of
the file, `tools/ci/coord-tick-branches.ts:59`, only checks existence (it takes live `clean` from `git status`), so
today no consumer trusts the stale value; the first one that reads the line would.

## Proposed fix

Option (b), writer side (the readers merge-queue*, coord-tick.ts, gate.ts are frozen): `builder:result` also records a
`status hash` line (sha1 of the porcelain text) after the five existing lines. A pure
`isBuilderResultStale(result, headSha, porcelain)` returns true when sha, the clean flag or the status hash differ from
the live values. Option (a) was rejected because its only possible hosts are the frozen files. Later: the coordinator
or merge-queue reader should call `isBuilderResultStale` and report "stale builder-result" instead of trusting the file.

## Test

Unit tests in `tests/repo/builder-result-file.test.ts`: round trip with the new line, legacy five-line files still
parse, stale on new HEAD, on tree change, on clean flag flip; a fresh result is not stale.
