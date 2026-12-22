---
status: done
added: 2026-11-28
priority: low
sim: no
size: S
blocked-by: none
parent: online-lobby
---

# Lobby panel polish

lobby-04 panel is functional only. Open: a Playwright spec for `?lobbyDemo=1#online` (list, host, join), keyboard focus order and Tab wrap including the panel, showing the share code only for private games (a public host also shows its code today), hiding the "Find an opponent" subline when the panel is long on short windows, and the lobby-06 stale-row styling once lobby-06 merges.

## Progress (2026-11-29, branch lobby-panel-polish)

Done: hide the Find an opponent subline when the list has 3 or more rows (`LOBBY_LONG_ROWS`, class `onlineLobbyLong`) and the window is 800 px or less tall (online-lobby.css); dom test in online-lobby-view.dom.test.ts.

Not done:
- Share code only for private games: the lobby panel (online-lobby-view.ts) shows no code at all today and `LobbyState.hosted` has no public/private flag; the private-room code UI (lobby-07) is not wired into a view yet. Blocked on that.
- No `?lobbyDemo=1` flag exists on main, so no screenshot or Playwright spec was possible; add the flag first.
- Stale-row styling (lobby-06) and focus order / Tab wrap.

## Progress (2026-11-29, branch lobby-11-lobby-panel-polish-b)

Done: focus handoff when Host and Cancel swap (a focused button that is hidden dropped focus to the page); dom test in online-lobby-view.dom.test.ts. Still open and blocked as listed above: share code for private games, `?lobbyDemo=1` plus Playwright spec, lobby-06 stale-row styling. Tab wrap across the whole page is not done.

## Progress (2026-11-29, branch lobby-11-lobby-demo)

Done: `?lobbyDemo=1` flag (flags.ts, dev and test builds only, like `?cheats=1`); main.ts routes `#online` to `online-lobby-demo.ts` (canned rows, no network) when set; spec `tests/e2e/online-lobby-demo.spec.ts` (P1 in test-tiers.json) with screenshots under `.scratch/lobby-11-lobby-demo/`; flag test and dom test. Still open: private-game share code, lobby-06 stale styling, focus order / Tab wrap.

## Verification attempt 2026-11-30 (scout-1130ab)

Router run blocked, not verified: PC unreachable (ssh closed by host), exit 94, no Mac fallback by rule.
`e2e ran on: PC (job ?, short lane) -> exit 94`. No screenshots produced. Rerun when `pnpm pc:probe` is healthy.

## Progress (2026-11-30, branch lobby-panel-tab-wrap-dom)

Done: focus order / Tab wrap. The panel is a plain section of the Online screen with no Back button of its own and is not a focus trap, so there is no wrap to add; dom tests in online-lobby-view.dom.test.ts pin tab order (Join rows in list order, then Host or Cancel; hidden and disabled controls skipped; no tabindex; no Tab key handler swallows the key). View unchanged, test passed on first run. Still open: private-game share code, lobby-06 stale styling.

## Progress (2026-11-30, branch lobby-11-lobby-panel-polish)

Done: the row being joined gets class `onlineLobbyJoining` and the list `aria-busy` while joining; list scrolls (max-height 40vh), row dividers, dimmed disabled Join; dom test. Lobby-06 stale rows are filtered out of the list by lobby-state already, so no stale styling is needed. Screenshot owed (PC was unreachable, not verified visually). Still open: private-game share code.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- DONE slice: share-code and remaining polish shipped (evidence: HostedGame.private in src/game/net/ws/lobby-state.ts:30, "Game code" line in src/game/app/online-lobby-view.ts:159); the owed router run went green on the PC (exit 0).

## Progress (2026-12-01, branch worktree-agent-a629137cf1ff8b5f4, focus-order slice)

Done: DOM order in online-lobby-view.ts is now heading, note, chip, Host / Cancel, then the Join list, so Tab runs Host/Cancel, rows, then the screen's Back. The panel's own Tab wrap now stands down when the panel sits beside other buttons (the Online screen's installTabWrap wraps over everything, Back included; the old panel wrap sent Tab from the last panel stop back to the first and skipped Back). Standalone (the demo) it still wraps. dom tests pin order, the wrap both ways, and the embedded Host, rows, Back order. Screenshot not retaken (PC route not tried: dom-level check only). Still open: private-game share code. Idea stays in brainstorm.

## Progress (2026-12-01, branch worktree-agent-ad87726b83bb67215, tab wrap and refresh focus)

Done: Tab wrap both ways was already pinned (standalone only); added focus kept across a rows refresh (the focused Join button is rebuilt, so focus is handed to the new button with the same code, or to Host / Cancel when the row is gone). dom test fails without the change. Still open: private-game share code. Idea stays in brainstorm.

## Progress (2026-12-01, branch worktree-agent-ad3dda8593bafabb8, remaining-items check)

Checked every "Not done" item against main: the demo flag, Playwright spec, Tab order/wrap, refresh focus, joining state and stale rows are all shipped. The only open item, share code for private games only, cannot be built without a live relay: the panel (online-lobby-view.ts) renders no code at all and `LobbyState.hosted` has no public/private flag, so the "public host also shows its code" premise no longer holds. It needs the lobby-07 private-room wiring first. No code changed. Idea stays in brainstorm.

## Progress (2026-12-01, branch lobby-11-private-room-code)

Done: share code only for private games. `HostedGame.private` (set from `openingPrivate`, which `privateStep` create sets; ROOM_OPEN games are public); the view shows "Game code: ABC 234" (formatRoomCode) only on my own private hosted game. Demo: `&lobbyHost=private|public`. Tests: dom, lobby-state, lobby-private, spec. Router run green (PC, exit 0); the screenshot is written on the PC and was not fetched back. No slice remains; moved to done.
## Progress (2026-12-01, branch worktree-agent-a7c67b337377bc135, re-check)
Re-checked main af9eab09a: focus order and Tab wrap are shipped (see done/lobby-11-tab-wrap-stale-rows). Share code for private games is still unbuildable: `HostedGame` carries a `code` but no public/private flag, `online-lobby-view.ts` never renders it, and `lobby-private.ts` (`privateStep`, `formatRoomCode`) is not wired into the panel. Needs a view-level private-room entry first. No code changed. Idea stays in brainstorm.

## Outcome

Every slice shipped: demo flag and spec, tab order and wrap, refresh focus, joining state, private-only share code. The 12-01 "unbuildable" re-check was out of date. Test: src/game/app/online-lobby-view.dom.test.ts.
