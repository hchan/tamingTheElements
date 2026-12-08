---
status: done
added: 2026-11-29
sim: no
size: S
blocked-by: none
parent: online-lobby
---

# Lobby wiring: three built, tested models that no scene imports

Measured 2026-11-29 with `git grep -n -E "display-name-control|lobby-chat-dock|RematchWire|RematchFlow" -- src | grep -v test`:
all three below are only imported by their own tests. The lobby is mounted from `online-quick.ts` (`mount()` ~l.466-475 via
`mountLobby`, and `startLive()` ~l.346 via `startQuickLobby` in `online-lobby-link.ts`). Wire them in three small slices (one PR each is fine,
all touch `online-quick.ts`, so one builder at a time).

Status 2026-11-29: slices 1 and 2 wired (name field, chat dock via `onState`/`onConnected`); slice 3 wired (`online-quick-rematch.ts`, `OnlineClient.relayCaps()` and the untagged no-rematch ERROR no longer surfaces as a server error).

## 1. Display-name control (`src/game/app/display-name-control.ts`, `createDisplayNameControl`)

- Today the name is only read: `online-quick-deps.ts` `liveLobby.name` calls `ensureDisplayName(safeStorage(), rng)`; the player cannot edit it.
- Wire: in `online-quick.ts` `mount()` after the lobby holder is appended (near `view.root.querySelector('#quickBack')?.before(...)`), append
  `createDisplayNameControl(safeStorage(), ensureDisplayName(...), onSaved).root` above the open-games list. `onSaved` must make the next
  `LobbyDeps.name()` (online-lobby.ts) return the new name; `deps.lobby.name` / `lv.name` already re-read per call, so keep a local `let name`.
  `safeStorage` is exported from `online-quick-deps.ts`; add it to `QuickDeps` (or a `nameControl?` dep) so tests inject a fake storage.
- Test: extend `src/game/app/online-quick-lobby.dom.test.ts`: mount the screen, type a valid name into `#displayName`, fire `change`, assert the
  fake storage holds it and the next hosted/join frame carries it (`nameText`); a rude name shows `.display-name-msg` and saves nothing.

## 2. Lobby chat dock (`src/game/app/lobby-chat-dock.ts`, `mountLobbyChatDock` / `lobbyChatState`)

- Today `online-quick.ts` l.466 mounts the generic `mountOnlineChat(view.root, deps.now)` and `chat?.attach(c)` only after `adopt` (match start), so a
  friend who joined my hosted game cannot chat before the hero pick.
- Wire: replace `mountOnlineChat` at l.466 with `mountLobbyChatDock(view.root, deps.now)`; keep `createChatSetting(dock.chat)` (l.467). In
  `online-lobby.ts` `mountLobby`, call `dock.sync(state, after)` on every `lobbyStep` state change (needs an `onState?(s: LobbyState)` hook in `LobbyDeps`,
  fed from `startQuickLobby` / `mount`) and `dock.attach(c)` with the lobby client in `startQuickLobby` after `connect()` succeeds. Pass
  `'playing'` / `'ended'` as `after` from the quick state machine so the dock follows the match.
- Test: new cases in `src/game/app/online-quick-live-lobby.dom.test.ts` using the fake lobby relay (`net/ws/fake-lobby-relay.ts`): browsing and
  hosting alone show no dock; `peerJoined` shows it; a new `matchId` clears the log. The pure part is already covered by `lobby-chat-dock.dom.test.ts`.

## 3. RematchWire routing (`src/game/app/online-rematch.ts`, `RematchWire`)

- Today the ended state's "Play again" (`again` in `online-quick.ts`, view button via `createQuickView`) always re-queues; nothing sends 0x28 or reads 0x29.
- Wire: when a match ends, build `new RematchWire(sock, caps, onChange, deps.now)` with a socket shim over `OnlineClient` (`send(frame): boolean`) and the
  relay caps from HELLO. Route: inbound 0x29 frames to `wire.onFrame(frame)`; untagged ERROR codes to `wire.onError(code)`; the client's MATCH_START
  event to `wire.onMatchStart()`; a 1 Hz timer calls `wire.tick()`. `again` calls `wire.again()` when `wire.available`, else re-queues as today; hide
  the button text variant when not available; when `flow.state.phase === 'requeue'` run the existing `find()`; show `rematchLine(state)` in the ended text.
  `OnlineClient` needs a raw-frame / error tap (see how `clientLobbyLink(c)` in `online-lobby-link.ts` reads raw frames).
- Blocker check: `ideas/brainstorm/online-quick-rematch.md` says the client side is done; `ideas/done/rematch-machine-wire.md` shipped the codec and
  wire (caps bit 2). The live relay support for 0x28/0x29 is the backend's; wire behind the caps bit so an old relay falls back to re-queue.
- Test: new `src/game/app/online-quick-rematch.dom.test.ts` with a fake socket: both press Again -> 0x28 sent, 0x29 peer-offered shows the line,
  MATCH_START starts the next match; caps bit clear -> plain re-queue; 15 s timeout -> re-queue. Pure state/wire is already covered by `online-rematch.test.ts`.

## Acceptance

`git grep -n -E "display-name-control|lobby-chat-dock|RematchWire" -- src | grep -v test` shows an importer under `src/game/app/online-quick*.ts` or
`online-lobby*.ts` for each; the three new tests fail without the wiring; `gate:fast` green. No `src/core` change.
