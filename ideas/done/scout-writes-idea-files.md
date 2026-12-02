---
status: done
added: 2026-12-01
sim: no
size: S
---

# Scouts emit idea files, not only text briefs

Problem: the read-only scout returns briefs as text; the coordinator must hand-copy each into ideas/ before a builder can claim it.

Evidence: scout output in 2026-12-01 ticks needed manual filing (see scout-runs-pool-check and scout-pool-check-each-slug in ideas/done).

Fix: the scout, or a helper (`scout:check --emit`), writes one ideas/brainstorm/<slug>.md per brief with front matter (status idea, added, sim, size, blocked-by), skipping slugs already in ideas/.

Test: feeding a scout output fixture to the helper creates the expected files, skips existing slugs, and the result passes tests/repo/ideas-queue.test.ts.
