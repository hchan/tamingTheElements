---
status: done
added: 2026-12-02
---
# Unit test for biggestUntracked in pc-snapshot

## Problem
`biggestUntracked` (tools/ci/pc-snapshot.ts) builds the "snapshot too big" message listing the largest untracked files. Nothing in tests/ calls it, so a reversed sort or a dropped cap would give a misleading message unnoticed.

## Proposed fix
Add tests/repo/pc-snapshot-biggest-untracked.test.ts using a throwaway `git init` repo under `.scratch/`.

## Test
Cases: empty input, ordering by size, default cap of 5 and explicit n, ties, ignored files excluded. Mutation (reverse sort, drop slice) must fail a case.
