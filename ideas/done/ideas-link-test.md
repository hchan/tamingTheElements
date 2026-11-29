---
status: done
added: 2026-11-28
---

# Test that relative links in ideas/ resolve

Idea files move between `brainstorm/`, `in-progress/` and `done/`, which left relative markdown links dangling. `tests/repo/ideas-links.test.ts` walks `ideas/{brainstorm,in-progress,done}/*.md`, extracts relative markdown links (skips URLs, anchors, code fences and inline code) and asserts each target exists.

- Size: S. Sim: no.

Shipped: 2026-11-28, `tests/repo/ideas-links.test.ts` plus 21 dangling links re-pointed to the files' current folders (no allowlist needed, under the 40 threshold).
