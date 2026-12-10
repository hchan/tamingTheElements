---
status: idea
added: 2026-12-10
sim: no
priority: low
---

# Hard AI target avoidance plan split

Goal: Close gaps in tools/sim/hard-target-avoidance.ts: guard presses are not split into AI plans (PARRY/DODGE/reflex), unseen hits understate the hit rate, and projectile id reuse within a tick goes undetected. Parent: hard-ai-spread.

Files: tools/sim/hard-target-avoidance.ts and its test.

Test: Tool test with a fixture trace covering each of the three gaps.

Acceptance: Guard presses are reported per plan, unseen hits are counted, and id reuse within a tick is detected.
