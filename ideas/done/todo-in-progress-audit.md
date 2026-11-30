---
status: done
added: 2026-11-27
shipped: one-off manual audit 2026-11-28 (4 shipped to done, 31 stale back to brainstorm); the idea-audit.ts script was not built
---

# In-progress idea audit (stale back to brainstorm)

- Goal: Ideas in ideas/in-progress with no commits for 6+ hours return to brainstorm so they can be picked again.
- Next step: Script reads each in-progress file, finds the last commit touching it or its wt-* branch, and git mv's it back with a note when older than 6 h; dry-run by default, run from the cron tick. Pairs with idea:claim.
- Files likely touched: tools/coord/idea-audit.ts (new), package.json, tests for the age rule
- Size: S
- Sim-blocked: no
- Shared files: package.json, docs/REPO-MAP.md

Shipped: tools/coord/idea-audit.ts + pnpm idea:audit (dry-run default, --apply moves stale ideas back), age rule tested in tests/repo/idea-audit.test.ts.
