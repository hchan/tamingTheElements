---
status: done
added: 2026-12-20
priority: medium
class: process
---

# gate:fast must run the ideas pin tests when a new `tests/repo/ideas-*.test.ts` is added

Evidence (2026-12-20): `ideas-one-folder-per-slug-1220` passed the builder's `gate:fast` but the merge queue reverted it (rc=21): the new `tests/repo/ideas-one-folder.test.ts` was missing from `IDEAS_PIN_TESTS` in `tools/ci/gate-docs-only.ts`, and `tests/repo/gate-fast-ideas-pins.test.ts` only ran in the merge. The coordinator fixed the list by hand.

- Goal: a builder's `gate:fast` runs `gate-fast-ideas-pins.test.ts` whenever the diff adds or renames a `tests/repo/ideas-*.test.ts`, `docs-idea*.test.ts` or `known-red-ideas-exist.test.ts` (affected-test selection in `tools/ci/gate-fast.ts`).
- Test: a unit test of the selection that fails on old main (new ideas-* file in the diff selects the pins test).
- Acceptance: `pnpm gate:fast` on a branch that adds an unlisted ideas-* test goes red before the merge.
- Size: S, files `tools/ci/gate-fast.ts` and its test only.

## Outcome

`gate:fast` now adds a `test:ideas-pins` step (tests/repo/gate-fast-ideas-pins.test.ts) when the diff adds or renames an ideas-*, docs-idea* or known-red-ideas-exist test (`ideasPinTestAdded` in tools/ci/gate-fast.ts). Test: tests/repo/gate-fast-pins.test.ts.

## Outcome

`gate:fast` now adds a `test:ideas-pins` step (tests/repo/gate-fast-ideas-pins.test.ts) when the diff adds or renames an ideas-*, docs-idea* or known-red-ideas-exist test (`ideasPinTestAdded` in tools/ci/gate-fast.ts). Test: tests/repo/gate-fast-pins.test.ts.
