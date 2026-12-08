---
status: done
added: 2026-12-01
---

# currentPlatform unit test

## Problem
`currentPlatform` in tools/ci/platform.ts returns `env.TTE_PLATFORM ?? process.platform`. Only indirect tests (clean-tree-test) exercise it; the override, the fallback and the empty-string case (`??` does not fall through) have no direct test, so a swap to `||` would go unnoticed.

## Proposed fix
Add tests/repo/ci-platform.test.ts calling `currentPlatform` with explicit env objects. No behaviour change.

## Test
`{TTE_PLATFORM:'linux'}` gives 'linux'; `{}` gives process.platform; `{TTE_PLATFORM:''}` gives ''. Mutation: `??` to `||` must fail the empty-string case.
