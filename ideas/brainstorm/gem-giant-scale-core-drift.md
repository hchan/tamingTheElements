---
status: idea
added: 2026-12-12
priority: medium
---

# gem-giant-scale-core-drift

Verified by scout 9 (read, and run where side-effect free).

- **Files:** src/game/app/gem-powerups.ts, src/game/app/gem-powerups-consts.test.ts, docs/design/element-gems.md
- **Goal:** gem-powerups.ts keeps view copies of sim numbers and one has drifted: GIANT_SCALE_PM = 2000 but the sim uses GEM_GIANT_SCALE_PM = 1700 (src/core/data/gems.ts line 38, retuned in c3fb00b03, SIM_VERSION 150). Line 3 still says 'the sim is not wired yet' (gems are wired, docs/BALANCE.md line 767). Set GIANT_SCALE_PM to 1700; rewrite the line-3 comment to say these are view copies of src/core/data/gems.ts constants that must match; change both 2000 values in docs/design/element-gems.md (line 19 scalePm, line 27 Double missile; GEM_DOUBLE_PM is 1700) to 1700. View output is unchanged because gem-giant-ring.ts uses min(GIANT_SCALE_PM, GIANT_HURTBOX_CAP_PM) = 1500 either way. Do not edit src/core or src/core/index.ts. Player-facing blurbs saying 'twice' are a design wording call: leave them.
- **Test:** gem-powerups-consts.test.ts imports from '../../core/data/gems' (relative deep import, precedent src/game/net/relay.test.ts:2) and asserts GIANT_SCALE_PM, GIANT_HURTBOX_CAP_PM, GEM_BUFF_TICKS, GEMS_PER_ROUND, GEMS_ON equal the core values; drop the hard-coded toBe(2000). Fails before the fix (2000 vs 1700).
- **Acceptance:** new test passes; tests/repo/element-gems-doc.test.ts and gem-giant-ring.test.ts stay green; lint passes; nothing under src/core changes.
