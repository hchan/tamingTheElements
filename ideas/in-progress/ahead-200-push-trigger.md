---
status: in-progress
added: 2026-12-14
sim: no
size: S
priority: high
---

# Ahead-200 push trigger

Owner 2026-12-15: when main is 200 or more commits ahead of origin/main, start an on-demand PC gate:commit and full e2e at once (not the 23:00 slot), fix reds through the verify-fix loop, and push through `pnpm push:main` once evidence is green. slo:check gets an `ahead` stage (warn 150, breach 200); coord:tick submits the runs at the breach; rule 11 and the OPTIMISTIC-CI cadence document it. No hand push, no force, never the Mac.
