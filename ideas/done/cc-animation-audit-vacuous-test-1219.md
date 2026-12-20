---
status: done
class: tests
added: 2026-12-19
priority: low
---

# cc-animation-audit-doc test checks nothing

`tests/repo/cc-animation-audit-doc.test.ts` asserts a dark-flag count `>= 0`, which cannot fail. Since static went live (SIM_VERSION 170) `docs/CC-ANIMATION-AUDIT.md` has no "dark by default" rows, so the per-flag loop runs zero times (determinism review of 161f3aa3f).

Fix: replace with a positive check that can fail (the doc names static as live since SIM_VERSION 170 and `STATIC_ENABLED` is true in src/core); prove it red by breaking the doc row locally.

## Outcome (2026-12-19)

Replaced the `>= 0` assertion with a positive check: the doc row names static as live since SIM_VERSION 170 and `STATIC_ENABLED` is true in src/core. Proven red by changing the doc row to `17X` locally, then restored.
