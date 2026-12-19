---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---

# VISUAL-QA.md behaviour claims check

Checked docs/VISUAL-QA.md against tools/visual/run.ts, run-modes.ts, playwright.visual.config.ts, visual.yml and the
`visual:*` scripts. Fixed drift: the manifest field list (bytes not size; added version, viewport, deterministic), what
pacing prints (one stats line, not a p50/p95/p99 table), the CI schedule (weekly cron plus dispatch, never on push), only
`capture` wiping output folders, extra args forwarded, and baselines regenerated through `pnpm visual:update`. Verified
unchanged: modes and scripts, output paths, tolerance and masks, platform baseline folders, the pacing gate numbers.
Pinned by `tests/repo/visual-qa-doc.test.ts`.
