---
status: done
added: 2026-11-28
sim: no | size: small | blocked-by: none
---

# Downed-shot crop clips the lying body at the right edge

Found while reviewing the downed-rise ease (downed-rise-ease). The downed screenshot crop cuts the lying body at its right edge. Widen the crop (or centre it on the body) and re-shoot.

Also check: the mid-rise tilt looks smaller than the smoothstep predicts. Measure the drawn angle at 25/50/75 % of the rise against the curve and fix the view or the expectation.

Acceptance: a real-game screenshot with the whole body inside the crop; a spec asserting the mid-rise angle within a stated tolerance.

Shipped: crop widened to 640 px (x from cx-260) so the lying body fits; the "smaller mid-rise tilt" was the shot, not the view: the CC view reads the tick once per frame, so a burst step collapsed the rise to its first frame (75 deg tip). The shot now steps the rise one tick per frame, and a spec asserts the drawn tilt at rise ticks 2/5/7 (20/50/70 
Shipped: crop widened to 640 px (x from cx-260) so the lying body fits. The smaller mid-rise tilt was the shot, not the view: the CC view reads the tick once per frame, so a burst step collapsed the rise to its first frame. The shot now steps one tick per frame, and a spec asserts the drawn tilt at rise ticks 2, 5, 7 (20, 50, 70 percent) against the smoothstep within 1 degree (measured exactly on it).
