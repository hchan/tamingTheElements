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
