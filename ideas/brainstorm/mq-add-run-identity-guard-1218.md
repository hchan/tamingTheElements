---
status: idea
added: 2026-12-18
priority: low
---
# mq-add: run the git identity fixture test before queuing

The a9ddbd3a rc=21 revert came from a new test that ran `git init` without the identity helper.

## Goal

`mq-add` runs `tests/repo/git-fixture-identity.test.ts` against the branch before queuing it, and refuses to queue on failure.

## Acceptance

- A branch with a test that runs `git init` without the identity helper is rejected at `mq-add` time.
- A test in `tests/repo/` covers the refusal.
