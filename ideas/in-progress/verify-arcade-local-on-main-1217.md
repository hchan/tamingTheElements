---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# Verify the arcade-local keys-hint fix on merged main

Verify-fix loop (owed): rerun `tests/e2e/arcade-local.spec.ts --repeat-each 5` via the router (PC) on main merged into this worktree, after the keys-hint fallback fix (see arcade-local-keys-hint-1280-red-1217.md). Failures would be fixed in src/game/app/arcade-keys-hint.ts or the spec (cap 3 rounds).

Progress:
- 2026-12-17: e2e ran on: PC (queue job raw-20261217-105953-short-3d0c4c, short lane, sha 3d26606, 2026-12-17T03:34-08:00) [MISMATCH: tested 3d26606 (snapshot base b6da64e), HEAD is b6da64e; NOT proof for HEAD] -> exit 99. Result: 45 passed, 0 failed, 0 skipped (`--repeat-each 5`, 11m25s). Exit 99 is only the sha mismatch from the uncommitted idea file in the snapshot; no test failure, no fix needed. Not rerun (router 99 is reported, not worked around); a rerun on a clean committed HEAD would give formal proof.
- Owed: one clean-HEAD PC rerun of `tests/e2e/arcade-local.spec.ts --repeat-each 5` (committed HEAD, no uncommitted idea file in the snapshot) for formal proof; the 45/45 pass above is not proof for HEAD because of the exit 99 sha mismatch.

Open 2026-12-19: clean committed-HEAD PC rerun of tests/e2e/arcade-local.spec.ts --repeat-each 5 (earlier 45/45 had exit 99 sha mismatch).
