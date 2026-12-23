---
status: done
priority: low
added: 2026-12-23
---

# push:main accepts an abbreviated sha

## Problem

`pnpm push:main <sha>` refused anything but a full 40/64 hex sha, so a short sha copied from `git log` failed.

## Proposed fix

`runCli` resolves a non-full argument with `git rev-parse --verify --quiet <x>^{commit}` to the full sha before the clean-main check and the push; an unknown or ambiguous one exits 2 with a clear line. Full shas pass through unchanged; an argument starting with `-` is refused.

## Test

tests/repo/push-main.test.ts (abbreviated sha resolves and pushes the full sha; unknown one refuses without pushing).

## Outcome

Done in tools/ci/push-main.ts; covered by tests/repo/push-main.test.ts.
