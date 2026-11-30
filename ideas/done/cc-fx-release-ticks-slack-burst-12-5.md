---
status: done
added: 2026-11-29
---
# releaseTicks('slack'/'burst') in cc-fx-look.ts returns 12.5 ticks

sim: no | size: small | blocked-by: none

src/game/fx/cc-fx-look.ts releaseTicks returns a fractional 12.5 for the slack and burst kinds; ticks are integers. Decide whether it is intended (view-only timing in ms converted) or a rounding bug, then either round with a comment and a test in cc-fx-look.test.ts, or record why 12.5 is correct in the test. View-only; do not touch src/core.

Verdict: intended, not a bug. Consumers (cc-fx-parts ccReleaseParts: u = age/len; cc-view: len > releaseAge) are continuous, so 12.5 is correct. Documented with a comment and a test.
