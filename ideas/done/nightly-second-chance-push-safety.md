---
status: done
added: 2026-11-30
---
# Nightly second chance must not push main's tip

Opus review of tools/ci/nightly-push.ts: the second chance pushed main's tip (commit 447ea0377) with only gate:commit in front, paired with a green verdict from an older run. Fixed: second chance pushes only e2e-evidenced shas (last green L, or tonight's tested sha on carried-over/unrelated reds), nothing when tonight did not run; the push gate is `gate:commit --full --force` after `git reset --hard <sha>` + `git clean -fd` in the nightly worktree.

Open (optional, not done): stop the push when the pushed sha descends the PC gate's `firstRedSha` while `tte-gate/pc-gate-status.json` is red, with a test.
