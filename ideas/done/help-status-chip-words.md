---
status: done
added: 2026-12-12
priority: medium
---

# Help: explain the BURN and MEND status chips

Help never says what BURN (damage over time, rain shortens it) and MEND (healing over time) mean; both live since SIM_VERSION 159/160. Add one guide line in `src/ui/screens/help-guide.ts` within the 100-character line limit (commit 69830e640) and cover it in `help-guide.test.ts`. No sim change. Check: `git grep -n "BURN\b\|MEND\b" -- src/ui` finds nothing outside tests.
