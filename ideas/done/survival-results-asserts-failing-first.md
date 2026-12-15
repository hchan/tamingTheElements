---
status: done
priority: low
sim: no
added: 2026-12-15
---

# Survival results asserts: prove they fail without the fix

survival-results-join-in-hint-stray and survival-share-line-fold each added an assert to tests/e2e/versus-survival.spec.ts, and neither was run against the unfixed code. Run the spec on the PC with each src change reverted and confirm the assert fails; tighten it if not.

Result 2026-12-15: join-in assert VERIFIED (fails with the `!again` guard reverted in arcade-versus.ts, PC job 20261215-053141-short-447076; passes restored, job 20261215-053259-short-e1ffaa). Share-line bounding-box assert NOT checked: branch survival-share-line-fold (aaaca174c) is unmerged and its assert is not in this spec yet. Keep in brainstorm until it merges.

Result 2026-12-15 (share-line, aaaca174c, all PC, snapshot runs of an uncommitted worktree so the router flags MISMATCH by design):
- Original bounding-box assert with the arcade-versus.ts hunk reverted: PASSED, job 20261215-063705-short-e75d89 (`e2e ran on: PC (queue job raw-20261215-063705-short-e75d89, short lane, sha 428e7c4, 2026-12-14T23:29-08:00)`). Not tight: the old layout put the row bottom at 719.56 px, just inside 720.
- Tightened: added an order assert (share row bottom <= first `.matchEndActions` top + 1) to tests/e2e/versus-survival.spec.ts.
- Tightened assert, hunk reverted: FAILED (Expected <= 406.25, Received 719.5625), job 20261215-073021-short-944887 (`e2e ran on: PC (queue job raw-20261215-073021-short-944887, short lane, sha f1e74c1, 2026-12-14T23:34-08:00)`).
- Tightened assert, fix restored: PASSED, job 20261215-073449-short-d8a852 (`e2e ran on: PC (queue job raw-20261215-073449-short-d8a852, short lane, sha e2ca04b, 2026-12-14T23:43-08:00)`).
