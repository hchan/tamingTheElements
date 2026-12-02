---
status: done
added: 2026-12-02
---

# Test authEnvNames in the nightly-fix claude diagnostic

## Problem

`authEnvNames` (tools/ci/nightly-fix-claude-diag.ts) lists which auth env vars are set when a fix-round claude call exits with empty stderr. It has no test. If it leaked a value, a credential would reach the nightly log; if it missed an auth var, the diagnostic would hide why the nightly fix could not run.

## Proposed fix

Add tests/repo/nightly-fix-claude-diag-auth-env.test.ts that calls `authEnvNames` with fake env objects holding dummy values only.

## Test

Cases: names only (a dummy value never appears in the output), empty env, several auth vars present (sorted), unrelated vars and unset or empty vars excluded. Mutation check: returning values or including all vars must fail a case.
