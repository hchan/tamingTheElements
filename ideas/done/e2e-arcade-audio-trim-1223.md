---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---

# Trim the arcade audio e2e spec

Goal: tests/e2e/arcade-audio.spec.ts (and audio-mute.spec.ts) show about 70 s in the newest nightly. Nightly figures run
high under load, so measure alone on the PC first. Under about 25 s alone: close as NO-GO with the number. Otherwise make
it cheaper without losing assertions (share a boot, cut fixed waits, or rotate secondary cases with pickDaySubset and a
`TTE_E2E_<NAME>_FULL` flag).

Acceptance: measured before and after seconds in the Outcome; `tools/ci/e2e-durations.json` `sec` matches the measurement;
no padded assertions.

## Outcome

NO-GO. Measured alone on the PC (`corepack pnpm e2e -- tests/e2e/arcade-audio.spec.ts tests/e2e/audio-mute.spec.ts`):
arcade-audio 5.7 s + 8.8 s, audio-mute 3.4 s = 17.9 s of test time (wall 21 s), under the 25 s threshold. The nightly's
70 s was load inflation. Recorded `sec` (18 and 9) is close enough, so no change to the spec or durations.
e2e ran on: PC (queue job raw-20261223-172203-short-d63766, short lane) -> exit 0.
