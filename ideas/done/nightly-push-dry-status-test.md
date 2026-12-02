---
status: done
added: 2026-12-02
---

# dryPushStatus has no direct unit test

## Problem

`dryPushStatus` (tools/ci/nightly-push-dry.ts) is the engine of `pnpm nightly:push --dry-run`, the by-day rehearsal of the 02:00 push. It was only exercised through `dryPush` and `main` in tests/repo/nightly-push-dry.test.ts, and nothing asserted that it never prints "WOULD PUSH" (or returns `pushed: true`) for a red, not-run, pending or missing nightly status. A dry run that wrongly says WOULD PUSH would hide a red night.

## Proposed fix

Add a direct test file only (no source change; tools/ci/nightly-push*.ts was frozen until after the 02:00 push). Reading the code found no bug: a missing status returns `{ code: 0, status: undefined }`, red / not-run / pending statuses route to the second chance (or no route) and never reach `pushCleanNight`, so no `git push` argv is built.

## Test

tests/repo/nightly-push-dry-status.test.ts: control (clean fresh status says WOULD PUSH), missing file, red, not-run (exit 94), pending, red with `--assume-fresh`; each asserts no WOULD PUSH, `status.pushed` false and no `git push` call. Mutation check: forcing the clean route in dryPushStatus does NOT fail the tests (pushCleanNight itself refuses a red night, a second guard); making reasonLines always say WOULD PUSH fails the red, not-run, pending and assume-fresh cases.
