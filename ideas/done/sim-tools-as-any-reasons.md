---
status: done
added: 2026-12-15
priority: medium
---

# sim tools: reasons on `as any`

Each `as any` in tools/sim/low-races/h.mts, tools/sim/low-races/lowraces.mts and tools/sim/team-weakness/mods.mts now has a one-line
reason comment. No lint rule or repo test encodes an `as any` convention (checked with git grep in tests/repo and eslint.config.*).
Comment-only change; behaviour and sim output unchanged.
