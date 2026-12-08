---
status: done
added: 2026-11-27
---

# Merge: app and scene test branches

Four finished test-only branches under src/ (platform, scenes, ui).

All branches are 1 commit ahead of main, test-only, none touch src/core, goldens or shared files (main.css, Hud.ts, action-bar.ts, arcade-hud.ts, pose-layer.ts, REPO-MAP.md).

| Branch | Sha | Queued | What | Duplicate |
|---|---|---|---|---|
| wt-gap-plat3 | dbecdfda | yes | createSaveStore fallback, ARCADE_PREVIEW key tests | no |
| wt-gap-scenes3 | 1033ec0b | yes | announceEarlyTag in arena-feeds.test.ts | no |
| wt-gap-scenes4 | 184f1aca | yes | feedCleanse and playCasts in arena-feeds.test.ts | no |
| wt-gap-ui10 | 7a0b3697 | yes | settings-touch and guide-icons dom tests | no |

Note: scenes3 and scenes4 both append to src/game/scenes/arena-feeds.test.ts, so the second merge may conflict (resolve by keeping both blocks); not duplicates.

Next step: merge via merge:queue (all queued).

Progress 2026-11-28: branch check: wt-gap-plat3 is merged (0 ahead); wt-gap-scenes3, wt-gap-scenes4 and wt-gap-ui10 are each still 1 commit ahead of main, unmerged.

Progress 2026-11-29: still live. wt-gap-scenes3, wt-gap-scenes4 and wt-gap-ui10 are each still 1 commit ahead of main and unmerged; wt-gap-plat3 is merged.

Done 2026-11-29: all four branches resolved. wt-gap-plat3 was merged earlier. wt-gap-scenes3, wt-gap-scenes4 and wt-gap-ui10 were already on main as rebased copies (44857a0cc announceEarlyTag, c48fba638 feedCleanse/playCasts, 1494effeb settings-touch plus 21cce2c5b guide-icons iconSvg); cherry-picks conflicted add/add and the main versions cover the same cases, so the branch copies were dropped. The wt-gap-* branches can be deleted.
