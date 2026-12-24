---
status: done
priority: high
added: 2026-12-23
---

# Move online-result e2e assertions to unit tests

Progress: 2026-12-23 builder added one dom test file (5 tests) and mapped every assertion of tests/e2e/online-result.spec.ts (see Outcome); the spec itself is left for the shrinking builder.

## Problem

tests/e2e/online-result.spec.ts (186 s recorded, 5 tests, two SwiftShader pages each) checks relay, client and screen logic that is not a journey (Testing Trophy: e2e only for journeys and wiring).

## Proposed fix

Point each assertion at an existing unit test or add one; no src change.

## Test

See the Outcome table.

## Outcome

New test file: src/game/app/online-quick-journey.dom.test.ts (5 tests; two quick-match screens, real OnlineClient and real RelayCore over in-memory sockets, arena stubbed). Checked: 5 consecutive runs green; with the verdict line mirrored wrong in online-quick-model.ts the first test failed; with the relay's chat forward disabled in src/core/relay/chat.ts both chat tests failed; both restored with git checkout. No src change.

Every assertion is pinned below. The pre-existing tests are cited by file:line as of main on 2026-12-23.

| spec:line | assertion | new home (test path:line) | notes |
| --- | --- | --- | --- |
| online-result:178-180 | both pages show Play again, status matches /match\|draw/, lines mirrored | src/game/app/online-quick-journey.dom.test.ts:76; draw :94; text pins online-quick-model.test.ts:70 | new |
| online-result:181-182 | no failure banner, no chat dock with relay chat off | online-quick-journey.dom.test.ts:76 | new |
| online-result:185-189 | relay records exactly one agreed result, no desync (RESULT_ACK 0) | online-quick-journey.dom.test.ts:76; HASH and RESULT frames online-quick-relay.dom.test.ts:56 | new plus existing |
| online-result:192-200 | Play again: both queue, second match-start, second result agreed (stray BATCH after endMatch dropped) | online-quick-journey.dom.test.ts:103; stray batch src/testing/net/online-client-match.test.ts:180; same sockets new matchId src/testing/net/online-scenarios.test.ts:290 | new plus existing |
| online-result:202-204 | Back goes to #main, settled | router wiring only; Back link shown: online-quick-screen.dom.test.ts:325 | keep (journey tail: one click and URL) |
| online-result:211-224 | cut socket resumes the same match, one match-start, agreed, no desync | src/testing/net/online-scenarios.test.ts:176; no second game online-quick-screen.dom.test.ts:294 | existing |
| online-result:211 | frames carried as binary WebSocket messages | src/testing/net/ws-int/online-client-binary.int.test.ts:31, :62, :85 | existing; browser binaryType path is the transport wiring, one journey on binary would keep it |
| online-result:232-245 | hidden tab 3 s: peer informed, no stall, ends agreed, one match, no failure | src/testing/net/online-scenarios.test.ts:245; lockstep src/testing/net/lockstep.test.ts:207; session setHidden src/core/net/session-audit-1218u.test.ts:218 | existing; the one line not unit-tested is the visibilitychange listener at src/game/scenes/Arena.ts:276 (Phaser scene), a one-line wiring |
| online-result:257-276 | stall timeout ends the match on the remaining page with "ended with no winner", no failure banner, Back shown | src/game/app/online-quick-relay.dom.test.ts:147, :160; forfeit 250 ticks src/testing/net/online-scenarios.test.ts:221; grace contract :241 | existing |
| online-result:262-272 | repeated skew-and-sweep finds peer-gone once; a finished match has none | tests/repo/online-peer-gone-sweep.test.ts:30, :49; relay src/core/relay/core-match.test.ts:153 and core-session.test.ts:132 | existing |
| online-result:220, 243, 275 | no second match-start after the drop | online-quick-screen.dom.test.ts:294; core.test.ts:127 | existing |
| online-result:300-304 | chat: a line goes both ways, own line tagged chat-you, peer line chat-opponent | online-quick-journey.dom.test.ts:134; dock glue online-chat.dom.test.ts:78; view online-chat-view.dom.test.ts:90 | new plus existing |
| online-result:308-313 | collapsed dock shows unread 1, aria-label "Chat, 1 unread", open clears it | online-quick-journey.dom.test.ts:134; online-chat.dom.test.ts:85; online-chat-view.dom.test.ts:48 | new plus existing |
| online-result:316-328 | relay never rate-limited three spaced lines; synchronous burst shows the "Wait" note | online-quick-journey.dom.test.ts:134 (burst after refill); online-chat.dom.test.ts:103; relay bucket core chat.test.ts:129 | new plus existing |
| online-result:331-334 | relay chat events carry counts only, never line text | online-quick-journey.dom.test.ts:134; src/core/relay/chat.test.ts:265 | new plus existing |
| online-result:336-346 | dock stays on the result screen, lines cross both ways, events still hold no text, one result | online-quick-journey.dom.test.ts:178; client src/testing/net/online-client-chat.test.ts:155; dock states online-chat.dom.test.ts:55 | new plus existing |
| online-result:347-358 | finished arena sits below the controls and inside the viewport | needs real layout (jsdom has none) | keep, as one extra assertion in the surviving journey |
| online-result:147-154 | arena starts at the top of the screen (top 0 to 2 px) in a match; menu icon hidden at the end | menu icon fold online-quick-screen.dom.test.ts:124; pixel top needs real layout | keep, one assertion in the surviving journey (user report on black margin) |
| online-result:48 | no console errors or page exceptions on either page | page-level smoke | keep, free in the surviving journey |

Verdict per test (for the shrinking builder):

- Test 1 (agreed result plus Play again): keep, trimmed to ONE journey: two pages, `?matchticks=100`, agreed result with mirrored lines, relay result agreed, the layout box checks (arena top and below the controls), Back to #main, no page errors. Drop the second match (Play again) and the chat-dock-hidden line: online-quick-journey.dom.test.ts:103 and :76 cover them.
- Test 2 (dropped socket resume over binary frames): deletable. Resume is online-scenarios.test.ts:176 and online-quick-screen.dom.test.ts:294; binary decode is online-client-binary.int.test.ts. Residual risk: the real browser binaryType path, which the one surviving journey can carry by setting `binary: true` in its rig at no extra cost.
- Test 3 (hidden tab still agreed): deletable. Logic at online-scenarios.test.ts:245 and lockstep.test.ts:207; only the one-line Arena.ts:276 listener is uncovered (wiring, covered by the nightly full run if kept anywhere else, or by the existing tests/e2e/pause-reasons.spec.ts which fires the same visibilitychange).
- Test 4 (Opponent gone after the stall timeout): deletable. online-quick-relay.dom.test.ts:147 and :160, online-scenarios.test.ts:221, tests/repo/online-peer-gone-sweep.test.ts, core-match.test.ts:153.
- Test 5 (chat both ways, unread, rate note, counts only, chat on the result screen): deletable. online-quick-journey.dom.test.ts:134 and :178 plus the dock tests listed. The one non-unit line (arena below the controls and inside the viewport with the dock open) moves into the surviving journey as a layout assertion.

Not covered without a browser (all named above as keep items): real layout boxes, the browser WebSocket binaryType path, the Arena.ts visibilitychange listener, the URL change on Back.
