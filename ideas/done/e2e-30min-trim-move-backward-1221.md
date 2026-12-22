---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---
# e2e 30-min trim: tests/e2e/move-backward.spec.ts (e2e-30min-trim-move-backward-1221)

Cut the wall time of tests/e2e/move-backward.spec.ts by 30% or more (stale recorded time 199 s in tools/ci/e2e-durations.json)
without losing product coverage that has no unit test.

## Outcome

Merged the reduced-motion test into the pax test: the OS preference is re-read live (`getPrefs`), so `page.emulateMedia({ reducedMotion: 'reduce' })` on the same page replaces a second arena boot. All assertions kept.
Before: 2 tests, 58 s (job raw-20261221-145859-short-7ffeb7, PC load1 avg 7.3). After: 1 test, 38 s (job raw-20261221-151301-short-754869, PC load1 avg 7.8). Cut 34.5%. The 199 s in tools/ci/e2e-durations.json was stale.
Rebuilt on main 2026-12-22 after the e2e-raw-waits floor revert (rc=21): main's deterministic-step spec now carries the merge; re-measured 1 test, 17 s test time / 22 s PC run (job raw-20261222-221422-short-fbaf74). The move-backward.spec.ts expects floor is lowered 8 to 7 (the merge drops the duplicate `expect(errors)` of the removed second test; same coverage).
