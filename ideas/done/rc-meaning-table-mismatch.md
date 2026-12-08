---
status: done
added: 2026-11-30
sim: no
size: S
priority: low
---

# Unify the merge-queue return-code table

Problem: tools/ci/mq-wait-pure.ts rcMeaning(9) says "conflict markers", but merge:queue returns 5 for conflict markers and 9 for deleted tests; the runner overlay in mq-markers.ts uses 9 differently.
Change: one module owns the rc table and meanings; mq-wait-pure.ts, mq-markers.ts and merge:queue import it; a test pins every code.
Files: tools/ci/mq-wait-pure.ts, tools/ci/mq-markers.ts, the merge-queue script, a new test.
