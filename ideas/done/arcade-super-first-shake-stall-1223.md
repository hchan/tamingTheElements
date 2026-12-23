---
status: done
added: 2026-12-23
priority: medium
size: S
sim: no
class: bug
---
# Camera shake of the first super cast on a fresh page sometimes runs past 10 s

The nightly red arcade-super.spec.ts:48 (first cast shake ends, 10 s) was fixed by reverting aa4cd85 (reduced-motion cast first, no shake wait; e2e-arcade-super-shake-red-1223). The cause was not found: arena.shaking() stayed true for more than 10 s on the first attempt of a fresh page, then passed on retry. Find why the first shake does not end (real-time camera effect under SwiftShader frame stalls vs tick time) with a unit test of the shake end condition, so the cheaper full-cast-first layout can come back.

## Outcome

Cause (likely, not reproduced off the PC): Phaser's camera shake ends only when the per-frame deltas fed to the camera add up to its duration, so a throttled or stalled loop on a fresh page leaves `shakeEffect.isRunning` (and `arena.shaking()`) true for seconds. Fix: `guardShake` in src/game/views/pose-shake.ts resets a shake once duration plus 1 s of wall clock has passed; the `shaking()` probe and `ShakeDecay.update` both use it. Test: `src/game/views/pose-shake.test.ts` (fails on old main). aa4cd85 is not restored here.
