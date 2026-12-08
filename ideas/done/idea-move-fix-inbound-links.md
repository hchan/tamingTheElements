---
status: done
added: 2026-11-30
---

# idea:move rewrites inbound links

Size S, no sim. `pnpm idea:move <slug> <folder>` moves the file but leaves relative links to it in other files under `ideas/` pointing at the old folder, so `tests/repo/ideas-links.test.ts` goes red on main (seen with `hourly-pc-gate-and-e2e-comms.md`, 10 dead links to ideas moved to `../done/`; builders keep hitting it).

Fix: in the idea:move tool, after the move, scan `ideas/{brainstorm,in-progress,done}/*.md` for markdown links whose target resolves to the old path and rewrite them to the new relative path. Test: move a fixture idea that another idea links to and assert the link resolves afterwards; it fails without the rewrite.
