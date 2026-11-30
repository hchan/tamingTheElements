---
status: done
added: 2026-11-30
---

# Unit test for nightly-fix-attempt.ts decisions

`attemptAndVerify` (tools/ci/nightly-fix-attempt.ts) is covered only through the full `fix()` harness. Add tests/repo/nightly-fix-attempt.test.ts that calls it with a fake `PrepCtx` (scripted `sh` and `git`, no real git, claude or network): preflight blocker, spend cap, hard stop, agent moved HEAD, skip markers, forbidden paths. Mutation-check one condition.
