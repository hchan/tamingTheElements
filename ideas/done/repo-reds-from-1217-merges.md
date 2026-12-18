---
status: done
added: 2026-12-17
priority: high
size: S
sim: no
---

# Repo test reds from the 2026-12-17 merges

The merge queue only typechecks, so three tests/repo reds landed: archon-board-doc-status (row G links in-progress while the idea has other OPEN slices; the test now allows that), gate-fast-ideas-pins (ideas-epic-slice-status listed in IDEAS_PIN_TESTS in tools/ci/gate-docs-only.ts), spawn-timeout-guard (timeout added to the git ls-files calls in gpu-art-doc and online-protocol-doc-env).

Result (2026-12-17): fixed on main by 35a33992d, pinned by tests/repo/gate-fast-ideas-pins.test.ts
