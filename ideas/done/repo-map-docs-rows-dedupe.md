---
status: done
added: 2026-12-12
priority: low
---

# REPO-MAP: stale intro and four docs rows

`docs/REPO-MAP.md` line 3 still says it describes the legacy Crafty.js game (removed 2026-11-10). Lines 23-25 and 27 are four separate `docs/` rows; merge into one, keep every link, add `docs/design/`.

test: `corepack pnpm vitest run tests/repo` green (REPO-MAP readers).
acceptance: `grep -c '^| `docs/`' docs/REPO-MAP.md` is 1; no link target lost.
