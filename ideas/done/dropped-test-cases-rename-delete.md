---
status: done
added: 2026-12-13
priority: medium
---

# dropped-test-cases misses renamed and deleted test files

`check()` in `tools/ci/dropped-test-cases.ts` lists only modified files (`git diff --name-only --diff-filter=M <base>...<head> -- tests`). A test file renamed or deleted in a merge is never examined, so cases lost with it go unreported and the script exits 0. Confirmed by running read-only against commit 6747752dc (a rename of `bake-rig.test.ts`): it printed nothing and exited 0; that exit was right only because the other cases moved to another file.

## Brief
- files: `tools/ci/dropped-test-cases.ts`, `tests/repo/dropped-test-cases.test.ts`
- goal: use `--name-status -M` with `--diff-filter=MRD`. For a rename compare the base's old path with the head's new path. For a deletion report each base case as `DROPPED <file>: <title>` unless the same title appears in a test file added by the same diff (a split or move). Feed this through the existing `droppedCases`.
- test: in a temporary git repo, (a) delete a `.test.ts` with two `it(` cases: exit 1 and two DROPPED lines; (b) rename the file and remove one case: exit 1, one DROPPED line naming the new path; (c) split into two new files with the same titles: exit 0. (a) and (b) fail first.
- acceptance: deleted or renamed file losing cases exits 1; pure move or split exits 0; `--help`, unknown-flag and bad-ref behaviour unchanged.
- sim: no. size: S.
