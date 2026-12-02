---
status: done
added: 2026-12-01
sim: no | size: S
---

# Test collectAgentBranches

Problem: `collectAgentBranches` in `tools/ci/coord-tick-branches.ts` (the git-reading half of the new "needs look" lines) has no test.

Shape: add a test with real fixture worktrees (clean, dirty, commits without builder-result.txt) created in a directory outside the repo dir.

Test: the new test is the deliverable; it fails if the git-reading logic misclassifies a fixture worktree.
