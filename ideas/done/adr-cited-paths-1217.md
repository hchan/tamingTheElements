---
status: done
added: 2026-12-17
sim: no
size: S
priority: low
---

# ADR cited paths still exist

status: in-progress
added: 2026-12-17
priority: low

tests/repo/adr-cited-paths.test.ts checks that every backticked src/, tools/, tests/, docs/ path and `pnpm` script cited in docs/adr/*.md exists. No drift found on 2026-12-17.
