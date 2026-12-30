# Online client (WebSocket relay)

The browser side of [ONLINE-PROTOCOL.md](ONLINE-PROTOCOL.md) (the contract; section numbers below refer to it). Code: `src/game/net/ws/config.ts` and
`online-client.ts`, over the 4a transport (`transport.ts`, `wire.ts`, `control-link.ts`). Status: the Online menu entry uses it as a guest-first quick match **only when `VITE_ONLINE_URL` is set** (see "Screen" below); builds without it still show
the Online entry, and its screen says online play is not available (the retired WebRTC screen is gone). Numbers marked **[estimate]** or **[choice]** are not measured.

## Configuration

One build-time value: `VITE_ONLINE_URL`, for example `https://relay.example.invalid`. `onlineConfig()` in `config.ts` is the only place that reads
`import.meta.env` for it; `parseOnlineUrl(value)` is the pure part. Only an `https://host` value counts; anything else (unset, empty, `http://`, a path)
gives `{ configured: false }`, which means "do not offer online entries". The WebSocket URL is the same host with `wss`. Nothing else in the client
knows the host.

The GitHub Pages build is static, so the value is **baked in at build time** (`VITE_ONLINE_URL=... pnpm build`, for instance as a repository variable
passed to the Actions build step). No value is committed to the repo (protocol open
question 10). A build without it simply has no online play.

## API (`OnlineClient`)

Everything the client touches is injected through `OnlineDeps`: `config`, `fetch`, `WebSocket` (constructor), `simVersion`, `now`, `after(ms, fn)`
(one-shot timer returning its canceller) and `random`. Tests give it fakes and a virtual clock; the app passes the browser's.

| Call | Result |
| --- | --- |
| `connect()` | `OnlineResult<WebSocketTransport>`: the connected transport for the session layer. Run once per client. |
| `joinQueue()`, `leaveQueue()`, `createRoom()`, `joinRoom(text)` | `boolean` sent (false: socket down, or the text cannot be a room code). Answers arrive as events. |
| `onEvent = (e) => ...` | `queue`, `room-created`, `room-peer`, `match`, `peer`, `result-ack`, `reconnecting`, `reconnected`, `resting`, `error`, `closed`. |
| `rttMs()`, `quality()` | Median of the transport's last 5 ping round trips and its `link-quality.ts` grade. |
| `steamStartUrl()`, `signInWithSteam(code)` | Steam only as plumbing: the `<base>/auth/openid/start` URL to navigate to, and the one-time code exchange (`POST /session {"kind":"steam","code"}`). |
| `close()` | Ends the link; the transport reports `closed`. |

`OnlineResult<T>` is `{ ok: true, value } | { ok: false, failure }`. Nothing throws on network errors. `OnlineFailure.kind`:

| kind | When | Player words (`friendlyMessage`) |
| --- | --- | --- |
| `not-configured` | no `VITE_ONLINE_URL` | "Online play is not available in this build." |
| `network` | fetch rejected, socket would not open, no WELCOME in 10 s or an attempt given up (see "Attempt limits") [choice] | "Could not reach the online service..." |
| `closed` | the Online screen's own: the client's `closed` event carried no failure (a clean close, code 1000, after WELCOME) while the screen was still searching or setting up | "The online service closed the connection. Try again." |
| `match-lost` | the Online screen's own: `reconnected` with `resumed = 0` while it held a match | "Reconnected, but the match could not be resumed..." |
| `update-needed` | ERROR `0x0003`, close 4003 (a hint when no frame came), or WELCOME with another version; never retried | "Update needed, reload the page." |
| `resting` | HTTP 503 from /session or /ticket (the only way a connecting client is told), a close 4011 hint with no frame, or ERROR `0x000B` while connected; `retryAfterSec` (0 = unknown) | "The game is resting. Please look again in about 1 h." (default 1 h when 0) |
| `server` | any other code of section 5 (`code`, `retryAfterSec`, HTTP `status`, 0 for a frame) | per code (room not found, room full, ...) |
| `bad-response` | a 2xx body without the expected fields, or a /ticket `url` that is not a `wss://` string | "The online service sent something unexpected..." |

After `resting` the client refuses `connect()` without any request until the wait is over (`restingSec()`); the caller should hide the entries for
that time. An in-frame `resting` is an event (the socket closes later, 4011) and is final once the socket drops: no reconnect.

## Flow

1. `POST /session {"kind":"guest"}` once; the token is kept in memory and reused until its `expiresIn` (24 h [choice]). Persisting it is the caller's job.
2. `POST /ticket` with `Authorization: Bearer <session>` for **every** socket, including reconnects. A 401 clears the session and fetches one fresh guest session.
   The response is `{ticket, url}` (wire v3): `url` is the full `wss://` address with the ticket in it. `VITE_ONLINE_URL` is only the HTTP base.
3. Open `url` exactly as given (nothing appended). Any failure before WELCOME (refused socket, an ERROR frame, a close, no WELCOME in 10 s) gets ONE fresh ticket
   and a second try; a second failure is a failed attempt. The handshake never answers ticket-invalid or resting, so the client does not look for them there; a
   version mismatch (frame 0x0003) is final. A `url` that is not a `wss://` string is `bad-response`, and no socket opens.
4. HELLO `{ver 3, simVersion, resumeSession}`; WELCOME is the answer. Every frame in both directions is one base64 text message (standard alphabet, padding, no
   line breaks; `src/game/net/ws/text-codec.ts`); a binary message whose bytes are base64 text is decoded the same way (the relay never sends one; `binaryType` is `arraybuffer` so order is kept), and anything else is dropped and counted in `malformed`.
   The ERROR frame is the authority for what a following close means; the close code is a hint only when no frame arrived (4003 update, 4011 resting). `connect()` resolves with the transport after WELCOME. The ping timer (every 2 s) starts.
5. Lobby frames (QUEUE_STATE, ROOM_*, MATCH_START, PEER_STATUS, RESULT_ACK) are decoded by the client; everything else goes to the transport. Malformed frames
   (wrong length, bad room code or event) are dropped; the transport counts them in `malformed`. RESULT is sent on every match end, including timeout and forfeit ends (reason 2 and 1). RESULT_ACK status 1 (waiting) does not end the match: the BATCH linger keeps flowing (about 10 BATCH/s, `lingerIntervalMs` in `src/game/net/linger.ts`, an estimate) and only status 0 and 2 end it. ACK 1 stops the transport's 500 ms RESULT retry (`RETRY_MS`); the client then re-sends RESULT every `RESULT_REPOLL_MS` (2000 ms) until ACK 0/2 or `RESULT_REPOLL_CAP_MS` (30 000 ms) after the first ACK 1 (`src/game/net/ws/result-poll.ts`, constants in `transport.ts`, both [choice, estimate]). Play again waits for the first ACK or `PLAY_AGAIN_ACK_WAIT_MS` (1500 ms) before it joins the queue. A rematch offer waits for ACK 0/2, at most `REMATCH_OFFER_TIMEOUT_MS`: the service refuses it while the other player's RESULT is missing. If the queue join that follows Play again is answered "busy" (that RESULT never came), the screen leaves the old match and searches on a new socket. BATCH frames are delivered at once even after a seq gap (idempotent, order independent); only PAUSE stays in order behind the gap (`src/game/net/ws/reorder.ts`).
6. **Reconnect** when the socket drops without 4003/4011/1000: events `reconnecting` (attempt n) and `reconnected` (`resumed` from WELCOME; MATCH_START is
   re-sent by the server and arrives as a `match` event with `resumed: true`). Attempts at 0, 1, 2, 4 s then 4 s again, +0..25 % jitter, capped at 30 s, each with a 
   new ticket. The window is 10 s in a match (the server's grace [choice]) and 60 s otherwise [choice]; then `closed` with `network`. In a match, a wait that would jump the grace is cut so that one try starts 400 to 500 ms before it ends (`LAST_TRY_LEAD_MS`, an estimate), unless the server's wait hint or the 1006 backoff reaches further. A replayed MATCH_START of a match the client has left (a queue or room frame lost with the link) is ignored once, and a resumed redial sends a search the service never confirmed. A reconnect that is not
   `resumed` (for example while only queued) means the caller must join the queue again.
   **Attempt limits** (`src/game/net/ws/attempt-limit.ts`, `online-client-handshake.ts`; all estimates). A step that hangs, instead of failing, is given up: each HTTP request after `HTTP_TIMEOUT_MS` (10 s, body included) and socket plus WELCOME after `HELLO_TIMEOUT_MS` (10 s), so a first connection ends in words and can be tried again. While rejoining a match the whole try (ticket, socket, WELCOME) has `MATCH_ATTEMPT_MS` (4 s), cut further so that a hung try does not stand in the way of the last one; a try that starts less than `MIN_CUT_ATTEMPT_MS` (1 s) before that cut counts as the last try and keeps the full 4 s. A link too slow to get one try through in 4 s cannot rejoin a match; it can still connect. An abandoned try does nothing more: its request is aborted and a late answer dropped, its socket is closed and sends no HELLO, and `close()` abandons the try in flight at once.
   **A late HELLO.** A resume HELLO already sent cannot be recalled, and the relay gives the place to whichever HELLO of a session it handles last, closing the other socket with 1000. So a client that has abandoned one treats a later 1000 without an ERROR frame as a drop and resumes again (once per abandoned HELLO), where it otherwise ends.
   **Session timeout.** A timeout is 250 update calls without new remote input (`timeoutTicks`); a packet that carries no new input (a heartbeat, a hidden-tab or concede flag) does not reset it. The limit is 1500 until the peer's first input arrives (`startTimeoutTicks`: it may still be loading), 1500 while the peer says it is hidden and 750 while PEER_STATUS says disconnected (`peerAwayTimeoutTicks`, `LockstepSession.setPeerAway`; an estimate: the relay's 10 s grace is the contract, the limit is grace plus one normal timeout as a backstop); a resume (not paused, or back) restarts the normal timeout. A timeout has no winner (who stalled is unknown): it sends RESULT winner 2 (none), reason 2, and shows "Connection lost. The match ended with no winner."; two such RESULTs agree. The Online record counts it as a draw only when something from the opponent arrived; a fight that never ran on their side changes no rating, as leaving before they start does. Of the relay's notices, only PEER_STATUS gone ends a match as the opponent leaving; a player who leaves on purpose also says so to the other (see "Screen").
   **Our own link** (`src/game/app/online-quick-flow.ts`). While our socket is down, and after the resume until the opponent's input is seen (the relay does not say whether they are cut too), the session is also held on `peerAwayTimeoutTicks`, so it does not forfeit inside the server's grace. After the relay has sent PEER_STATUS gone it answers the stayer's RESULT with ACK 2 (there is nothing to compare with); that ACK is not shown as "The two games ended differently".
   **Limits (seen over simulated links, `src/game/app/online-links.dom.test.ts` and its kit; not changed).** A link back within about 9.5 s rejoins the match and the fight goes on (tries at about 0, 1, 3, 7 and 9.6 s against the 10 s grace, `src/game/app/online-short-drop.dom.test.ts`); a later one cannot, and both screens say so. A half-open cut (the relay never sees the close) of 6 s or more ends with "Connection lost" on both, because the stayer is not told and times out after 5 s. On the pick screen a half-open player who never comes back leaves the other on "Waiting for your opponent to choose..." until the relay notices the dead socket. Nothing is ended by a timer: after 60 s on that screen (`src/game/app/online-pick-wait.ts`) it says the opponent may have gone and adds "Find a new opponent", which starts a new search on a new socket; a slow opponent who chooses later still plays.
7. The transport is created once with a hub socket that survives reconnects. Within a match its `seq` counter, reorder buffer and ControlLink continue across a
   reconnect (`startMatch(matchId, true)`); frames sent while the socket is down are dropped, which the session's redundancy repairs.
8. **Per match.** MATCH_START carries the relay-assigned `matchId` (from 1 per pair). The client calls `transport.startMatch(matchId, resumed)`: for a new match
   (`resumed = 0`) it resets the BATCH/PAUSE seq, the reorder buffer and ControlLink; for a resume it keeps them. `resumed` is true when the matchId is that of the match still in progress (after a
   `resumed = 1` WELCOME, or a repeated MATCH_START), so a duplicate is harmless; a WELCOME with `resumed = 0` ends that match, and a new pair with matchId 1 is still new.
   Match-phase frames (BATCH, PAUSE) with another matchId are dropped (`staleMatch`); PEER_STATUS and RESULT_ACK with another matchId are not emitted. The session's
   `match` option must equal the MATCH_START matchId (it is the packet `match` byte). HASH, DESYNC and RESULT go out with seq 0 and do not use BATCH/PAUSE numbers.
9. An unsolicited RESULT_ACK `2` (relay-detected hash divergence, or a RESULT whose peer is gone) is handled like any RESULT_ACK of the current match; an unsolicited
   `0` or `1` (no RESULT sent for this match) is ignored. ERROR `0x0005` (busy, including the queue cap) is an `error` event, which the screen ignores on the hero pick
   and in a fight (a queue join that crossed the start of a rematch). A close with code 1000 of an old socket (takeover resume) is ignored because only the current socket's close counts.
10. `inMatch` (which picks the 10 s versus 60 s reconnect budget) is cleared by RESULT_ACK 0 or 2 for the current match (status 1 keeps it) by joining a queue or room again, and by a WELCOME with `resumed = 0`.

## Screen

`src/game/app/online-route.ts` picks the `#online` screen: `onlineConfig().configured` (the only reader of `VITE_ONLINE_URL`) gives `online-quick.ts` (own lazy
chunk), otherwise the quick match shows "Online play is not available in this build.". Old WebRTC `?join=` links land on quick match (the link is not read there).
The screen is a state machine (`online-quick-model.ts`); every async continuation checks a `gen` counter, so a left screen or replaced client never touches the page.

| State | Player sees | Controls |
|---|---|---|
| idle | "You choose three heroes once an opponent is found." | Find, Back |
| connecting, queued | Connecting, then waiting time | Cancel (sends the queue-leave frame) |
| matched | Opponent found, hero pick (three heroes); once the opponent's pick is in, that they are ready (never what they picked) | Ready, Leave |
| waiting-pick, checking | Waiting for the opponent's pick, then the setup check | Leave |
| playing | The arena, link line (round trip and loss) | Leave |
| ended | Winner and rounds, or opponent left | Play again, Back |
| resting | The service is resting (deadline kept in storage across reload) | Back |
| update | Another protocol or sim version | Reload, Back |
| busy, failed | Plain-words message | Try again, Back |

A tab from before a deploy would only be paired with tabs as old as itself, so each build writes `sim-version.json` (the Vite config does it). The screen reads it
(`online-stale-build.ts`, past the browser cache) when it opens, on Find, on Play again and when the open games are asked for; a higher number than the tab's own shows
"update" unless a match is on screen. Missing or lower answers are ignored (dev server, CDN lag).

Flow: Find connects (guests only), joins the queue, and on MATCH_START (checked: sim version, slot, input delay 0..8, batch 1..8 **[choice]**) both sides swap
hero picks and run the setup handshake on the control pipe with the server seed, then the arena starts with the announced timing capped for the client: input delay at 3 (`ONLINE_MAX_START_INPUT_DELAY`) and batch every at 2 (`ONLINE_MAX_BATCH_EVERY`), see `checkMatch` in `online-quick-model.ts`. A dropped socket that was only
queued re-queues after `reconnected` with `resumed = 0`. A resting notice during a match is shown when the match ends. The words Classic, Arcade, ruleset, Capture,
room and friend never appear. Tests: `online-quick-screen.dom.test.ts`, `online-quick-relay.dom.test.ts`, `online-route.dom.test.ts`, `online-quick-model.test.ts`, `online-quick-setup.test.ts`.

**Leaving, and a fight that stands still.** Leave, browser Back and closing or reloading the page during a fight send the concede flag (`sayLeaving` in `online-quick-logic.ts`) twice, in the BATCH and in a PAUSE frame, so one lost frame does not turn a leave into a dropped connection (once a BATCH of the match has arrived, the transport hands the PAUSE to the session as the packet; before that it is a leave from the check and concedes no fight, and a relay "gone" that overtakes a concede the fight has not read yet, as in a background tab, is left to the session). So the other player reads "The match ended: a player left." and their device records a win; the leaver's records the loss (at once, or on the next Online screen after closing or reloading the page), unless a link is down or the opponent's arena has not started. Nothing is sent once the fight is decided, and each device records that result at the knockout. When a fight has not moved for 50 updates (about a second) the status line says "Waiting for the connection...", or "Waiting for your opponent to start..." while nothing from the opponent has arrived yet (their arena is still loading); a dropped link's own line wins over both. Closing or reloading the page during a fight also leaves a note in the tab's session storage, and the next Online screen in that tab says once "Your last match ended because you left the page.". On the hero pick, Leave, browser Back, closing the page and "Find a new opponent" send the PAUSE frame with the forfeit flag (`sayLeaving`), which the relay passes on unchanged: the other player reads "Your opponent left." at once. The relay keeps that match until its own notice, so their screen closes its socket and "Play again" joins on a new one; an older build ignores the frame. In the same way, "Play again" after an opponent left mid-fight joins on a new socket. An ERROR that ends the hero pick (busy and no-room do not) is left the same way, with a closed socket, so the opponent is told (`online-quick-pick-error.dom.test.ts`). Ready, or the opponent's choice, does not talk over the reconnect or away line on the pick screen. Not covered: leaving while one's own arena is still loading sends nothing the other reads. If both frames are lost, the other player cannot tell it from a dropped connection: the relay sends the same PEER_STATUS for both, so no win is given. Tests: `online-bad-link.dom.test.ts`, `online-small-faults.dom.test.ts`, `online-leave-lost-1228.dom.test.ts`.

## Tests

`src/testing/net/online-client-{connect,match,service,stall}.test.ts` with helpers in `online-client-pair.ts` (fake fetch, fake WebSocket, fake backend, `FakeRelay` for match frames): happy path with two clients, ping and
grade, rooms, refused and expired tickets, reconnect with backoff and continuing `seq`, giving up, attempts that hang (`online-stalled-try-moves-on-1227`; over the relay rules in `src/game/app/online-short-drop.dom.test.ts`), kill switch (HTTP and in frame), version mismatch,
not configured, malformed frames, network errors and a silent server, Steam plumbing, two consecutive matches on one client (rematch and requeue), stale
PEER_STATUS, the 60 s idle budget after a match, unsolicited RESULT_ACK 2, matchId wrap 255 to 1, busy 0x0005 and a takeover close 1000. `ws-transport.test.ts` covers `startMatch`, the matchId filter and seq 0 for HASH/DESYNC/RESULT.

## Spec points

Resolved: both resume rules are in `docs/ONLINE-PROTOCOL.md` section 7, and `decodeLobby` lives in `src/game/net/ws/lobby-codec.ts`.
