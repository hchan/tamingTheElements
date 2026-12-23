---
status: done
added: 2026-12-22
sim: no
size: S
priority: high
class: process
---

# idea:move rewrites cited paths tree-wide

One branch that moved ideas between folders was reverted by the merge queue three times, each time by a different repo test catching a stale `ideas/<folder>/<slug>.md` path (docs-idea-paths, e2e-idea-paths, src-idea-paths).

- A: `pnpm idea:move` rewrites every tracked text citation across docs/, tests/, tools/, src/game/, src/ui/, ideas/, .claude/; src/core files are never rewritten, only listed in a note.
- B: `ideaLinkTests` in tools/ci/mq-add-guard.ts selects every `tests/repo/*idea*.test.ts` when the branch touches ideas/, docs/, tests/e2e/, src/game/, src/ui/ or known-red.json.

## Outcome

Shipped: `idea:move` rewrites `ideas/<old>/<slug>.md` citations across docs, tests, tools, src/game, src/ui, ideas and .claude (src/core only listed), via pure `rewriteIdeaPaths`/`selectRewriteFiles` in tools/ci/idea-move.ts; `ideaLinkTests` in tools/ci/mq-add-guard.ts now runs every `tests/repo/*idea*.test.ts`. Tests: tests/repo/idea-move.test.ts, tests/repo/mq-add-guard.test.ts.
