---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---
# gate:fast always runs the fast ratchet tests

On 2026-12-17 a PC gate:commit failed on `tests/repo/argv-unknown-flag-ratchet.test.ts` and `tests/repo/no-tmpdir-in-tests.test.ts`, which gate:fast skipped because it only runs tests related to changed files. `RATCHET_TESTS` in tools/ci/gate-fast.ts is now part of `PIN_TESTS` and always runs by name (about 3 s measured). Pinned by tests/repo/gate-fast-ratchets.test.ts.

Closed 2026-12-19: shipped in fe97f8444
