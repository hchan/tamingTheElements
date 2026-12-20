---
status: in-progress
class: balance
added: 2026-12-19
priority: high
sim: yes
---

# Magic retune: Gale lock 750 -> 1750 (cyclonius and pax 2v2 with magic on)

Source: Opus plan after the M10c NO GO (cyclonius -6.8, pax -6.4 in 2v2 with magic on; they are always partners, partner offset 6 in tools/sim/run-match-types.ts:57).

Cause (likely, not proven): Gale costs 2000 with a 750-tick lock (src/core/data/arcade-magic.ts:49, paid in src/core/sim/systems/arcade/elemental.ts:73-75). The AI casts it whenever dist > ARCADE_AI_FAR_PX (arcade-ai.ts:171), and cyclonius is the only ranged air hero, so Gale fires every 1000 ticks and drains the team's shared magic pool; pax's Stoneskin, Cleanse and bench Heal get nothing. Magic off, Gale fires every 1750 ticks.

Task 1 (data only, no SIM_VERSION bump, no golden change; MAGIC_SPELLS is read only when withMagic is on): set the Gale lock to 1750 in arcade-magic.ts:49 with a comment; test in magic-spells.test.ts: with magic on and a full pool a second Gale is refused until 1750 ticks pass. Acceptance: gate:fast green, no golden fixture changes.
Task 2 (measure, coordinator-run, no code): 2v2 and 1v1, magic off and on, 256 seeds each, `TTE_SIM_FLAGS=withMagic=$F corepack pnpm -s cpu:slot tsx tools/sim/run-match.ts --tournament --ruleset arcade --team-size 2 --agents scripted,scripted --seeds 256 --seed 5000 --json`; compare with cmp2.cjs (older copy in .claude/worktrees/agent-a82a6d43e97c5a35f/.scratch/m10c). GO if every hero is within 5.0 pp in both modes. Noise is about 1.7 pp.
Task 3 (only if pax still fails): Stoneskin (arcade-magic.ts:50) cost 1000, lock 1750, same test and measure.
Optional: ArcadeView `magic` field (observation.ts:415) so Gale casts only from a full pool.
Risks: fiara -3.6 and curomo +4.5 are near the bar; one sim-changing agent at a time.

Task 1 outcome (2026-12-19): Gale lockTicks 750 -> 1750 in arcade-magic.ts with comment; new test in magic-spells.test.ts (fails on old data, passes now); existing 2000-cost test now reads each hero spell lock. No SIM_VERSION bump, no golden change. Tasks 2 and 3 remain (coordinator measures).

Task 3 outcome (2026-12-20): Stoneskin cost 2000 -> 1000, lockTicks 750 -> 1750 in arcade-magic.ts with comment; new test 'Stoneskin costs 1000 with a 1750-tick lock: a second cast is refused until then' in src/core/sim/systems/arcade/magic-spells.test.ts; the cost/lock test now reads each spell's cost. No SIM_VERSION bump, no golden change. Coordinator measures.
