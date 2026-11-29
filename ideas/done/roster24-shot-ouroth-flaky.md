---
status: done
added: 2026-11-28
---

# roster24-shot ouroth case flaky

Nightly full e2e (2026-11-28, main d162b902b): `tests/e2e/roster24-shot.spec.ts` "ouroth" failed; treated as load noise (P2 polish, does not block pushes) until `pnpm e2e:flake` classifies it. Next step: repeat run on the PC, then fix the test (wait or window) or the app race.

## Findings (2026-11-28, roster24-shot-ouroth-flaky)

- Nightly record (dev.tte.nightly-e2e-collect.log): only `ouroth wyrm-coil: cast shots, no page errors` failed, class `flaky-on-retry`, error `Test timeout of 60000ms exceeded.`, inside a 3 h / 556-test full run (15 reds in that run, so a loaded PC). It passed on retry. No page error or assertion failure.
- Repeat runs, `pnpm e2e -- tests/e2e/roster24-shot.spec.ts -g ouroth` (3 tests: sheet render, wyrm-coil, scorch-breath), 6 runs: 18/18 passed, 40-63 s per run of 3 (about 15 s per test, 4x headroom under the 60 s test timeout). Ran on the PC every time (5 short lane, 1 full lane).
- Cause: load-induced timeout (estimate, not reproduced in isolation). Each cast test does a goto, a menu pick, `waitForArena` (30 s action cap), three `step` + double-rAF + canvas screenshot rounds; under SwiftShader contention the sum can pass 60 s. Nothing ouroth-specific in the spec.
- No spec change made: a fix (`test.slow()` on the cast loop) cannot be verified without reproducing the failure, and a spec that passes without it proves nothing. Revisit only if it recurs outside a full run; then add `test.slow()` to the CASTS loop and repeat-run under load.
- `tools/ci/known-red.json` entry (titleIncludes "cast shots, no page errors", P2) stays open; not edited here (outside this WP's files).

## Shipped (2026-11-28)

Verified on main 4ffb4f480: spec green on 3 of 3 PC short-lane runs (jobs 20261129-004919-short-ca42dd, 20261129-010748-short-4e84bf, 20261129-013843-short-25686c); known-red entry set to fixed.
