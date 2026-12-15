---
status: idea
priority: low
sim: no
added: 2026-12-15
---

# Survival results asserts: prove they fail without the fix

survival-results-join-in-hint-stray and survival-share-line-fold each added an assert to tests/e2e/versus-survival.spec.ts, and neither was run against the unfixed code. Run the spec on the PC with each src change reverted and confirm the assert fails; tighten it if not.

Result 2026-12-15: join-in assert VERIFIED (fails with the `!again` guard reverted in arcade-versus.ts, PC job 20261215-053141-short-447076; passes restored, job 20261215-053259-short-e1ffaa). Share-line bounding-box assert NOT checked: branch survival-share-line-fold (aaaca174c) is unmerged and its assert is not in this spec yet. Keep in brainstorm until it merges.
