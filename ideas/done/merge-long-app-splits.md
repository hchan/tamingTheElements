---
status: done
added: 2026-11-27
---

# Merge backlog: long-app function splits (src/game/app)

Finished unmerged refactor branches (chunk 06), all queued in a chain. Each splits one long function into helpers. No src/core, goldens or shared files (main.css, Hud.ts, action-bar.ts, arcade-hud.ts, pose-layer.ts, REPO-MAP.md): no. No duplicates.

| Branch | Commit | What |
|---|---|---|
| wt-long-app5 | 1d24c0e5 | mountTutorial helpers + dom test |
| wt-long-app6 | ec20371c | createQuickView buildPicker/buildButtons + dom test |
| wt-long-app8 | 131ca94e | tourScreen view/launch helpers (tour.ts) |
| wt-long-app9 | 3f33e3c4 | arcadeVersusScreen helpers |
| wt-long-app10 | bd839639 | replayViewerScreen toolbar/opener/file-input/recent helpers |
| wt-long-app15 | dbb3ff64 | createChatView helpers |
| wt-long-app16 | a13eca06 | firstRunHint card/fade/busy-watch helpers |
| wt-long-app17 | 5db6d28d | mountOnlineChat key/send/refusal helpers |

Chain: all queued. Next step for every branch: merge via merge:queue.
Conflict watch: app8 (tour.ts) and app16 (first-run-hint.ts) overlap wt-idea-touch; app15 and app17 are separate files (online-chat-view.ts vs online-chat.ts).

Progress (2026-11-28): not yet merged, still ahead of main: wt-idea-touch(1) wt-long-app10(1) wt-long-app15(1) wt-long-app16(1) wt-long-app17(1) wt-long-app5(1) wt-long-app6(1) wt-long-app8(1) wt-long-app9(1).

Closed 2026-11-30: obsolete, work already on main (tools/ci/size-grandfather.json longFunctionFiles is empty, MAX_LONG_FUNCTION_FILES = 0, eslint max-lines-per-function 120 enforced on src/game and src/ui; renderSmooth measured 90 lines; old wt-long-* branches thousands of commits behind main)
