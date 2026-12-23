---
status: done
priority: high
class: chore
added: 2026-12-23
---
# Nightly e2e: derive the *_FULL flags by scanning tests/e2e

The hand list E2E_FULL_FLAGS made every rotation branch edit one shared file. Derive the flags by scanning tests/e2e (specs and support) when tierSpecEnv('rest') runs.

## Outcome

`e2eFullFlags(root?)` in `tools/ci/nightly-e2e-flags.ts` scans `tests/e2e/**/*.ts` (specs and support) for `TTE_E2E_*_FULL` on every call (root from `import.meta.url`); `tierSpecEnv('rest')` uses it, `E2E_FULL_FLAGS` is gone, so rotations never edit a shared list. Test: `tests/repo/nightly-e2e-full-flags.test.ts` (fixture dir under `.scratch/`). Documented in docs/TESTING.md.
