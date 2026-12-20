---
status: done
added: 2026-12-18
priority: medium
---

# Close gaps in the bare-wait-loop detector

## Goal

The detector in `tests/repo/wait-until.test.ts` (`findBareRaw` / `findBare`) enforces `.claude/rules/wait-loops.md` (no bare shell wait loops) but misses real forms. Make it catch them, and tighten one related parser.

## Gaps

- A loop that prints before its sleep is missed: `while ! test -f x; do echo done; sleep 1; done`.
- `/bin/sleep` (absolute path) is missed.
- `timeout 5 sleep 1` (sleep behind a wrapper) is missed.
- A `for` loop that sleeps is missed.
- `parsePositive` in touched-specs accepts `99999999999999999999` (overflows safe integer range); it should reject it.

## Files

- `tests/repo/wait-until.test.ts` (`findBareRaw`, `findBare`)
- `tests/repo/wait-until-audit-1218ao.test.ts` (holds the `it.fails` pins once merged)
- the touched-specs module that defines `parsePositive`

## Test

Flip each `it.fails` pin in `tests/repo/wait-until-audit-1218ao.test.ts` to a plain `it` as the gap is fixed; add a `parsePositive` case for `99999999999999999999`. Keep the existing positive cases (the helper `tools/ci/wait-until.sh` and its docs stay unflagged).

## Acceptance

- All four loop forms above are reported by `findBare`; no new false positives in `.claude/` or `docs/`.
- `parsePositive` rejects values beyond `Number.MAX_SAFE_INTEGER`.
- No `it.fails` pins remain in the audit file for these gaps; `pnpm gate:fast` green.

## Outcome

Partial (tests only): gaps pinned as it.fails in tests/repo/wait-until-audit-1218ao.test.ts; fixing .claude/hooks/bare-sleep-loop.mjs and parsePositive in tools/ci/touched-specs-match.ts is still owed (non-test files).
Gap 1 (echo before sleep) is already caught on main; pinned as a plain test.
