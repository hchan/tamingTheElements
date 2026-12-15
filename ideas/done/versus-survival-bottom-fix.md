---
status: done
added: 2026-12-15
sim: no
size: S
priority: high
---

# Versus survival 720 fit fix

Cause: survival-new-best-line (2b8aec1a4) added a `.dailyResultNote` paragraph to the results share row, which had no CSS (stacked block rows), pushing Change fighters to 772 px at 1280x720. Fix: `#arcadeResults .dailyResultRow` is a wrapping flex row in match-end.css (no content removed).

E2E (record below).
- versus-survival.spec.ts passed on committed HEAD: `e2e ran on: PC (queue job raw-20261215-075250-short-b1cac0, short lane, sha 56d10d9 = snapshot of HEAD 8989b21, 2026-12-14T23:57-08:00) -> exit 1` (the 1 failure is versus-desktop-grid.spec.ts:8 at 1280x720, pick screen, a separate red; bar.y 588; not this change).
- Before the fix, main 900316d: job 20261215-074736-short-2c7377, survival bottom 772.4.
