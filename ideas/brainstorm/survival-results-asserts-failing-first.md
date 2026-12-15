---
status: idea
priority: low
sim: no
added: 2026-12-15
---

# Survival results asserts: prove they fail without the fix

survival-results-join-in-hint-stray and survival-share-line-fold each added an assert to tests/e2e/versus-survival.spec.ts, and neither was run against the unfixed code. Run the spec on the PC with each src change reverted and confirm the assert fails; tighten it if not.
