---
status: done
added: 2026-12-08
priority: low
---

# Decide the dropped worktree-agent-* branches

`pool:check --next` lists these as held-done; nothing was deleted. Proposed decision per branch:
- ad4c42e1 (worktree-agent-ad4c42e122ce3b881, 1 commit c003299b0 Sindarosa squarer silhouette, hero-silhouette-proportions): re-file or merge if the art is still wanted, else delete.
- a30e2c8b (sf-training-mode): no local branch found; nothing to delete, drop the held entry.
- ace01afc (worktree-agent-ace01afcbad10fe16, 0d4155aa7 bench support markers, support-bench-hud): check whether main has the feature; re-file if not, else delete.
- a24a54db (worktree-agent-a24a54db327112ba8, 781d95b57 sweep of ideas, pool-check-stale-brainstorm-sweep): stale 187-file sweep, delete.
- ae530f57 (worktree-agent-ae530f57b03fa599c, d9e50dbca Drop the itch.io build): owner says no itch work and itch was dropped; delete if main already has the drop.
Acceptance: each branch deleted or re-filed as its own idea; the owner or coordinator does the deletion.

## Findings

Of the five held entries, four have a local branch (333 `worktree-agent-*` branches exist in total; only these were checked). Measured with `git rev-list --count main..<b>`, `git cherry main <b>` and `git diff --stat main...<b>`.

| Entry | Branch | Tip | Ahead of main | git cherry | Touches | Verdict |
|---|---|---|---|---|---|---|
| ad4c42e1 | worktree-agent-ad4c42e122ce3b881 | c003299b0 Sindarosa squarer silhouette | 1 | 1 unpicked | sindarosa rig spec/rig.json/shadow.png, prep.lock (4 files) | safe to delete (content on main): main's `tools/assets/portrait-rig/spec/sindarosa.json` already has frame 280 and the E/SE/NE tail 135/118 and neck 112/106 values via "Merge Sindarosa silhouette 280 and rebake (PLAYABLE-24)"; only the SHA differs. The rig.json/shadow.png bake outputs were not diffed byte by byte. |
| a30e2c8b | (none) | n/a | n/a | n/a | n/a | safe to delete (nothing to delete): no local branch; drop the held entry |
| ace01afc | worktree-agent-ace01afcbad10fe16 | 0d4155aa7 Draw bench support markers on bench chips | 1 | 1 unpicked | bench-support-draw.ts(+test), hud-portraits.ts, test-hook.ts (5 files) | safe to delete (content on main): main has the feature under other names (bench-support-markers.ts, bench-support-feed.ts, bench-support-events.ts, `__TTE__.benchSupport`, `benchSupportLabels`). The branch's separate bench-support-draw.ts is not on main, so this is a different implementation, not a copy. |
| a24a54db | worktree-agent-a24a54db327112ba8 | 781d95b57 Sweep merged ideas to done | 1 | 1 unpicked | 187 files (ideas moves, known-red.json) | safe to delete (content on main): stale sweep against old main; ideas have since moved on main |
| ae530f57 | worktree-agent-ae530f57b03fa599c | d9e50dbca Drop the itch.io build | 1 | 1 unpicked | 29 files, -300 lines (itch workflow, playwright.itch.config.ts, tools/itch, docs) | has unique work: main still has `playwright.itch.config.ts`, `build:itch` and `e2e:itch` in package.json, so the drop never landed. Owner says no itch work; re-file as an idea (rebase the commit) or discard. |

The idea's guess that ae530f57's drop was already on main is wrong. The guess that a24a54db is stale holds. ad4c42e1 and ace01afc are on main under other commits.

Deleting branches is the owner's call; none were deleted.
