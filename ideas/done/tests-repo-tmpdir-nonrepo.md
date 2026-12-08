---
status: done
added: 2026-12-02
sim: no | size: S
---

# tests/repo: migrate the two "outside any git checkout" tmpdir users to .scratch

## Problem

`tests/repo/browser-slot-owner.test.ts` and `tests/repo/push-alarm-hook.test.ts` stay on the `LEGACY_TMPDIR_USERS`
allowlist in `tests/repo/no-tmpdir-in-tests.test.ts`. Each has a case that needs a directory outside any git checkout;
under `.scratch` git finds the parent repo, so the "not a repo" assertion would fail.

## Proposed fix

Run the code under test with `GIT_CEILING_DIRECTORIES` set to the fixture dir's parent, so git stops searching upward and a
`.scratch` dir behaves as non-repo. Pass it through the spawned process env, or set `process.env` in the test with restore in
afterEach when git is called in-process. Then move both files to `.scratch` via the `scratchRoot()` pattern with cleanup and
remove them from the allowlist. If a file uses its own upward `.git` search, explain why and keep it allowlisted.

## Test

Targeted vitest on both files and `no-tmpdir-in-tests.test.ts` is green; the "outside git" case is shown to fail under
`.scratch` without the ceiling env. No non-test files change.
