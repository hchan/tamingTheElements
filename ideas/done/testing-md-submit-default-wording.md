---
status: done
priority: low
added: 2026-12-13
---

# TESTING.md: bare nightly:submit is the important tier

After `e2e-submit-default-important-tier`, `pnpm nightly:submit` with no `--tier` queues the important tier. docs/TESTING.md ("Nightly full e2e") still said it queues the full suite. The section intro and the submit paragraph now say important tier by default and `--tier full` for the full suite. Other docs (OPTIMISTIC-CI, PROCESS-FLOW) already said so.
