---
status: done
added: 2026-12-15
priority: high
---
# fix-stale-allowlists-1215

Red main (tests/repo): two allowlists went stale after merged fixes. `tag-busy-line.spec.ts` no longer has an inline rAF (e2e-tag-busy-line-flake-evidence), and `vsDaily` now has a CSS rule (e2e-red-picker-bar-2v2-partner). Both entries dropped, as their tests ask.
Guard gap: a builder that removes the last use an allowlist covers must run the whole tests/repo project (already the rule); the two builders ran only their spec.
