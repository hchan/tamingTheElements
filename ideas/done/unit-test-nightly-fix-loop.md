---
status: done
added: 2026-11-30
size: S
---

# Unit test for tools/ci/nightly-fix-loop.ts

`pnpm pool:check --next` lists `tools/ci/nightly-fix-loop.ts` as untested. Add `tests/repo/nightly-fix-loop.test.ts` pinning `fixInner`: a numeric `prepNight` result is returned as is and `attemptAndVerify` is not called; a context is passed through to `attemptAndVerify` and its exit code returned. Tests only, no tools/ci edits.

Done: tests/repo/nightly-fix-loop.test.ts pins fixInner.
