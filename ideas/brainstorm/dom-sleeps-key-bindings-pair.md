---
status: brainstorm
priority: medium
added: 2026-12-15
Sim: no
---

# DOM sleeps in the key-bindings pair: resolve the merge conflict

Branch `dom-sleeps-key-bindings-pair` (commit d824942ec, "Replace real sleeps in key-bindings dom tests") aborted in `merge:queue` with exit 4: conflict in `tests/repo/dom-no-real-sleeps.test.ts`, where concurrent dom-sleeps merges edited the same ALLOW_MAIN list.

Goal: in that branch's worktree, merge current main, resolve the conflict so the key-bindings entries are removed and every other entry already on main stays, run eslint on the changed files, `pnpm typecheck`, and the touched vitest files (dom project), then commit once (no push). The coordinator queues the merge afterwards.
