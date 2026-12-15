---
status: done
added: 2026-12-15
priority: high
---

# Nightly timeout reds 2026-12-15

Nightly full e2e at 879146e (PC job raw-20261215-060014-full-95e88e): 379/382 passed; 3 reds, all `Test timeout of 60000ms exceeded`:
`headless-fixed-tick-shots.spec.ts` (hit streak fan; light hit probes) and `pseudo3d-hero-effects.spec.ts` (a super lights the hero up).

Cause: load flake, not a logic bug. The same specs passed earlier in the same run at 35-60 s of SwiftShader shot time; under full-suite load they
cross the 60 s default. No recent merge touched the code they drive; the sibling specs already carry the same fix (`test.setTimeout(180_000)`,
shot-specs-timeout-red-fix, fix-red-1209-shots-timeouts).

Fix: `test.setTimeout(180_000)` on the three tests (no waitForTimeout, no known-red entry).

Verify (3 repeats, committed HEAD): PC e2e 20261215-080151-short-a20150, 9 passed, 0 failed (durations 35-60 s; the super test sits at 55-60 s, so the headroom matters).
e2e ran on: PC (queue job raw-20261215-080151-short-a20150, short lane, sha 2c4247f = snapshot of HEAD a9afa97) -> exit 0
