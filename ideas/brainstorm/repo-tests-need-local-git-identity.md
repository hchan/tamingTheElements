---
status: idea
added: 2026-12-01
sim: no
size: S
---

# tests/repo fixture repos must not depend on a global git identity

## Problem

The PC gate was red on `tests/repo/merge-batch.test.ts` with `fatal: empty ident name`: production code under test ran `git rebase` in
a fixture repo with no identity, and the PC has no global identity. `merge-batch-test-git-ident` (done) fixed that one file only.

## Proposed fix

A shared fixture helper that always writes a repo-local `user.name`/`user.email`, plus a `tests/repo` guard that every file creating a
fixture repo (`git init`) uses it. Run the repo tests in CI with `GIT_CONFIG_GLOBAL=/dev/null` and `GIT_CONFIG_NOSYSTEM=1` so the Mac reproduces the PC.

## Test

The guard scans `tests/repo/*.test.ts` for `git init` without the helper or a local identity and fails on any hit; it fails today for any file lacking the setup (the done idea listed audit candidates).
