---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Review of two stray agent worktrees (2026-12-16)

Both worktrees are 1 commit ahead of main and add only one `ideas/brainstorm/*.md` file. Neither has uncommitted changes.
The topic (nightly red `online-result.spec.ts:166` "both pages end a short match and the relay records it agreed") is already
covered on main by `ideas/brainstorm/online-result-connection-lost-red.md` (8/8 PC reruns, hypothesis, next steps) and
`ideas/done/online-result-flake-stress-run.md` (commit a0016bce7, 20/20 green stress run).

| Worktree (dir / branch) | Commit | Content | On main already? | Verdict |
|---|---|---|---|---|
| `.claude/worktrees/agent-a92e813ff0dbecdfc` / `worktree-agent-a92e813ff0dbecdfc` | 0c8b4bf1f | adds `ideas/brainstorm/red-online-result-agreed.md` (23 lines): 3/3 PC reruns pass, load-flaky classification | Yes in substance: `online-result-connection-lost-red.md` (same test, same sha d2d4b1c, 8/8 pass, same load hypothesis). Nothing named `red-online-result-agreed` on main; its open slice (20x stress) was done by a0016bce7 | DROP |
| `.claude/worktrees/agent-ad140baf6257f2587` / `worktree-agent-ad140baf6257f2587` (locked) | a2845d343 | adds `ideas/brainstorm/red-online-result-stress.md` (13 lines): stress run not run, exit 94 (PC down) | Superseded: the 20x stress ran green on main (a0016bce7, merged 92c812347); this file records only a failed attempt and has no builder-result.txt | DROP |

Evidence: `git log main..<branch> --stat` shows one added file each; `git ls-tree -r main --name-only | grep red-online-result` is empty
(the slugs are new but the content is duplicated); `git log main --oneline | grep online-result` lists 92c812347/a0016bce7.

## Commands for the coordinator (nothing was run)

The second worktree is locked, so it needs `git worktree unlock` first. Both branches are unmerged, hence `-D`.

```
git worktree remove .claude/worktrees/agent-a92e813ff0dbecdfc && git branch -D worktree-agent-a92e813ff0dbecdfc
git worktree unlock .claude/worktrees/agent-ad140baf6257f2587 && git worktree remove --force .claude/worktrees/agent-ad140baf6257f2587 && git branch -D worktree-agent-ad140baf6257f2587
```

(The first worktree has an untracked `.scratch/`, so add `--force` if remove refuses.)
