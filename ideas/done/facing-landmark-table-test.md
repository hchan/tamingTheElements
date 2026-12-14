---
status: done
priority: high
sim: no
added: 2026-12-14
---

# Test: art head side agrees with NATIVE_FACING for all 24 heroes

files: src/game/assets/native-facing-landmarks.test.ts (new; imports native-facing.ts read-only). Goal: from tools/assets/portrait-rig/spec/<hero>.json and r24/*.landmarks.json, head or eye x minus feet x on the 400 px canvas: below -20 must be west, above +20 must not be west; fiara and treenoc via an explicit allow-list. Acceptance: passes on today's table, fails if nykra is changed to east. Do not edit native-facing.ts or tests/e2e/hero-facing-*.
