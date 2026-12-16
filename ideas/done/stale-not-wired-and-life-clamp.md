---
status: done
added: 2026-12-16
priority: low
---

# Stale "not wired" comments and the survival lifePm clamp

Fix "not wired" comments that now have production importers (survival-run, daily-best-line, daily-challenge, daily-challenge-record, training-frame-data), add tests/repo/not-wired-comment-truth.test.ts, and share one `clampLifePm` (non-finite becomes 1000) between survivalAdvance and survivalCarryLifePm.
