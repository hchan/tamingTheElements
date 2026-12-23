---
status: idea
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
