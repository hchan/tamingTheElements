---
status: done
added: 2026-12-12
priority: medium
---

# Bloat Slime shot spec times out on its last screenshot

The Bloat Slime painter fix (bloat-slime-painter-burst-1212, merged) shows the burst puddle in real-game shots, but its e2e (short lane, PC job raw-20261212-213533-short-3dc232) exited 1: the spec times out at 60 s on its final `locator.screenshot` ("waiting for element to be stable") on both attempts. All four shots were still saved. Two earlier runs passed on retry; one timed out on both attempts. Measured, not diagnosed: the builder did not run the same spec on main.

Next: rerun the spec 3 times on main through the e2e router (PC only) and 3 times on the merged painter commit; if only the painter commit fails, find why the element never settles (an animated glob or ring under the locator) and screenshot a fixed clip instead; if both fail, record it as known-red with the message. No `waitForTimeout`. Remaining visual weak spot: the other globs hide behind the foe's target ring; re-shoot after the fix and move `signature-slot3-ishimi` to done when the spec is green.

## Findings (2026-12-12)

Cause: not an animated element. The spec takes 37-60 s on the PC (stepLive plus four full-canvas shots under SwiftShader), so the default 60 s test timeout expired on whichever call was running, the last shot. On main (painter fix included) it failed 6 of 6 (two router jobs, 3 repeats each, no retries); a clip-screenshot variant still failed 2 of 3 (one pass at 55 s), so the clip was dropped. Fix: `test.slow()` in the spec; 3 of 3 green after (37-40 s each, job raw-20261212-230457-short-96d2f2).
