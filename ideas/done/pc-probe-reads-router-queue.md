---
status: done
added: 2026-11-30
sim: no
size: S
priority: low
---

# pc:probe tells PC down from PC busy via the e2e router queue

Problem: a builder read an e2e router queue wait as "PC down".
Change: pc:probe reads the router queue and reports "busy (N queued, holder X)" versus "down".
Files: tools/ci/pc-probe.ts, the tools/ci/e2e-route.ts queue reader, test.
