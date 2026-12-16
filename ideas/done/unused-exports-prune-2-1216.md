---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Prune more unused exports in game and ui (pass 2)

Second pass of unused-exports-prune-1216. Scan (`.scratch/unused-exports-prune-2-1216/scan2.sh`: files-per-identifier count over src, tests, tools, docs, ideas, e2e, md) found 367 exported
interface/type/const/function symbols in src/game and src/ui whose name appears in no other file. 25 lost the `export` keyword (each still used inside its file; typecheck, eslint, depcruise
and sibling tests pass). Skipped: files from pass 1, index.ts, options/deps interfaces, test kits. About 340 remain.

| File | Symbol | Evidence |
|---|---|---|
| src/game/app/ai-concede.ts | ConcedeWatch | 0 outside refs, 2 inner |
| src/game/app/ai-concede.ts | ConcedeEvents | 0 outside refs, 2 inner |
| src/game/app/board-controller.ts | BoardPoint | 0 outside refs, 2 inner |
| src/game/app/board-controller.ts | BoardInput | 0 outside refs, 2 inner |
| src/game/app/board-controller.ts | BoardInputResult | 0 outside refs, 2 inner |
| src/game/app/board-draw.ts | REACH_COLOR | 0 outside refs, 2 inner |
| src/game/app/board-draw.ts | REACH_CONTEST_COLOR | 0 outside refs, 2 inner |
| src/game/app/board-draw.ts | DrawState | 0 outside refs, 2 inner |
| src/game/app/board-draw.ts | ItemStyle | 0 outside refs, 2 inner |
| src/game/app/board-frame.ts | FrameResult | 0 outside refs, 2 inner |
| src/game/app/board-layout.ts | CellLayout | 0 outside refs, 3 inner |
| src/game/app/board-layout.ts | BandLayout | 0 outside refs, 3 inner |
| src/game/app/board-menu-option.ts | BoardMenuScreen | 0 outside refs, 3 inner |
| src/game/app/board-power-banner.ts | POWER_BANNER_FADE_MS | 0 outside refs, 4 inner |
| src/game/app/board-power-banner.ts | POWER_BANNER_POINTS | 0 outside refs, 4 inner |
| src/game/app/board-power-banner.ts | PowerBannerFrame | 0 outside refs, 2 inner |
| src/game/app/board-probe.ts | ProbeContest | 0 outside refs, 2 inner |
| src/game/app/board-reach.ts | ReachSquare | 0 outside refs, 2 inner |
| src/game/app/board-result-card.ts | BoardResultSide | 0 outside refs, 7 inner |
| src/game/app/board-result-card.ts | BoardResultCard | 0 outside refs, 3 inner |
| src/game/app/board-result-card.ts | BoardCardLayout | 0 outside refs, 2 inner |
| src/game/app/board-route.ts | StartRoute | 0 outside refs, 2 inner |
| src/game/app/board-split-flash.ts | SplitFlashRect | 0 outside refs, 2 inner |
| src/game/app/board-split-flash.ts | SplitFlashFrame | 0 outside refs, 2 inner |
| src/game/app/chat-emote-row.ts | ChatEmoteRow | 0 outside refs, 2 inner |
