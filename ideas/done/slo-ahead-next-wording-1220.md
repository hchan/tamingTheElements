---
status: done
added: 2026-12-20
sim: no
size: S
priority: low
---

# slo-ahead next-hint wording matches rule 11

The `next:` hint of the `ahead` SLO stage (`AHEAD_NEXT` in tools/ci/slo-ahead.ts) now names the rule 11 flow in order:
`pnpm pc:gate submit --force`, `pnpm nightly:submit` (only when none is pending), then `pnpm push:main <sha>` on green evidence.
Pinned by tests/repo/slo-ahead-audit-1218v.test.ts.
