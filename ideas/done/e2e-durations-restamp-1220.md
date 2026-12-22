---
status: done
added: 2026-12-20
priority: medium
---

# e2e durations re-stamp and measured-vs-target line (1220)

tools/ci/e2e-durations.json was stale (2026-12-02). The nightly collect now merges measured per-spec seconds
(`tools/ci/e2e-restamp.ts`: only specs that ran, never lowered to 0) into a proposal file
`<status dir>/e2e-durations.restamped.json` (the tracked file is not edited by collect, like known-red close proposals) and prints one line
of what changed, plus one line with the tier's measured total seconds against the 1800 s target. Test: `tests/repo/e2e-restamp.test.ts`.
Follow-up: a step that copies the proposal into the tree in a worktree commit.

## Outcome

Shipped: 77ca03c4e (collect proposes re-stamp); the copy-into-tree step is a follow-up not tracked here.
