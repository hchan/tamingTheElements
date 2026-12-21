---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: chore
---

# Trim tests/e2e/arcade-local.spec.ts wall time

Goal: cut the solo wall time of `tests/e2e/arcade-local.spec.ts` (about 63 s in the nightly run) by at least 20% without losing coverage.

## Result (2026-12-21): under 20%, spec change reverted

Router runs on the PC, short lane, 8 tests, all green both times.

- Before: job raw-20261221-164003-short-60c041, 72 s Playwright wall (1.2m), tests 4.1 / 5.2 / 13.7 / 15.7 / 11.7 / 4.6 / 5.6 / 5.0 s.
- After: job raw-20261221-164636-short-96cc3f, 58 s wall (57.5 s), tests 4.0 / 7.7 / 13.8 / 5.8 / 5.4 / 5.2 / 4.0 / 4.8 s. Wall cut 19.4%.
- Change tried: drop the real-time wait for the 8 s key hint fade in test 4 (15.7 s to 5.8 s; fade is covered by `src/game/app/arcade-keys-hint.dom.test.ts` and `src/game/app/arcade-versus-hint-mount.dom.test.ts`, but no other e2e spec checks it), and step 155 instead of 300 ticks in test 3 (no measurable effect, cooldown is 150 ticks).
- Only test 4 really moved (-9.9 s, 15% of the 65.6 s test sum); the 1024x768 test (11.7 to 5.4 s) was first-boot warm-up noise in the baseline, not the change.
- Next: test 3 (13.8 s, the 3v3 tag duel) is the biggest remaining cost; the fade drop alone could ship if the owner accepts losing the e2e fade check.

## Outcome

Shipped (coordinator accepted 19.4% against the 20% bar): `tests/e2e/arcade-local.spec.ts` drops the 8 s wall-clock key-hint fade wait (fade covered by `src/game/app/arcade-keys-hint.dom.test.ts` and `src/game/app/arcade-versus-hint-mount.dom.test.ts`) and steps the tag cooldown 155 ticks. PC solo: 72 s -> 58 s, 8/8 green (raw-20261221-164003-short-60c041 -> raw-20261221-164636-short-96cc3f).
