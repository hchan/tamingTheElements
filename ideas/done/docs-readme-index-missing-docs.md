---
status: done
added: 2026-12-12
priority: medium
---

# docs/README.md index misses 16 docs

`docs/README.md` omits ART-REFERENCES, BALANCE-24-REPORT, CC-ANIMATION-AUDIT, CLAUDE-SETUP, GPU-ART, MULTIPLAYER-DESIGN, NETCODE, ONLINE-LIVE-LOBBY-RUNBOOK, ONLINE-MEASURE, OPTIMISTIC-CI, PERFORMANCE, PROCESS-FLOW, RELAY-PACKAGE, ROUND-PACING, SECURITY-GATES, VISUAL-QA. Add one row each (summary from the doc's first heading); mark retired docs. New `tests/repo/docs-index-complete.test.ts` (node:fs only) fails for any docs/*.md other than README.md with no link in the index; model on docs-orphans.test.ts.

acceptance: new test fails before the README edit and passes after; links.test.ts green.
