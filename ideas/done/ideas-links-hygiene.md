---
status: done
added: 2026-11-28
shipped: links repointed to current folders; tour-fight-stage-and-continues-hud moved to done
sim: no | size: small | blocked-by: none
---

# Fix broken idea links (tests/repo ideas-links, ideas-queue)

Four broken links and one missing idea file fail `tests/repo/ideas-links` and `ideas-queue` on main:

- `e2e-on-the-job-server` and `e2e-queue-short-lane` link to each other (one moved folders).
- `snag-trap-and-team-modes-findings` links to `brainstorm/tag-swap-forced-vs-voluntary.md` (now in done).
- `ability-usage-metrics` and `ability-effects-weather-terrain-art` link to `brainstorm/shards-of-ice-no-hits.md` (moved or missing).

Repoint each link to the file's current folder, or create the missing idea file if it never existed. Run both repo tests.

Also: move `ideas/*/tour-fight-stage-and-continues-hud.md` to `ideas/done/` with a Shipped line naming `tourStageChip` (the chip already exists), and fix its inbound links.
