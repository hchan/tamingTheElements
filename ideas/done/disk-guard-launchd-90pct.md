---
status: done
added: 2026-11-29
---

# Durable disk cleanup every 30 min above 90% full

sim: no | size: small | blocked-by: none

Owner 2026-11-29: a launchd job (plist template in tools/ci/launchd/, install line printed, not auto-installed) runs every 30 min and, when the data volume is over 90% used, runs the disk guard: remove merged, clean, unlocked agent worktrees (move ~/claudetmp/rm-merged-wt.sh into tools/ci/rm-merged-worktrees.sh with a test over a temp repo), then the cache tiers. Never touches ~/claudetmp, locked worktrees or unmerged work. Test: the percent check and the worktree filter with a fake df.

Done 2026-11-29: tools/ci/rm-merged-worktrees.sh, tools/ci/disk-guard-90pct.sh, tools/ci/launchd/dev.tte.disk-guard.plist.template, tests/repo/disk-guard-90pct.test.ts.

Install (owner, by hand; fill {{REPO}} and {{HOME}} first):

`sed -e "s#{{REPO}}#$HOME/tamingTheElements#g" -e "s#{{HOME}}#$HOME#g" tools/ci/launchd/dev.tte.disk-guard.plist.template > ~/Library/LaunchAgents/dev.tte.disk-guard.plist && launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/dev.tte.disk-guard.plist`
