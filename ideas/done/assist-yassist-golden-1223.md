---
status: done
added: 2026-12-23
priority: medium
---
# yAssist golden replay

No golden replay uses yAssist, so knob-off identity on the assist path rests on one 3000-tick seed comparison in tests/repo/arcade-assist-ai-dark.test.ts. Add a yAssist golden, or compare more seeds, before the assist flag flips.

## Outcome

Done without a golden: tests/repo/arcade-assist-ai-dark.test.ts now compares, with the knob as shipped, a full-state FNV hash every 50 ticks (1500 ticks) of the yAssist-on run against the yAssist-off run on 9 seeds, each in 1v1 and 2v2 (18 match pairs, about 5.4 s). The assist block and the yAssist flag bit are masked (the intended difference). Proven red when one command bit is flipped in the knob-on run. No golden, baseline or SIM_VERSION change.
