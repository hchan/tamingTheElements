---
status: done
added: 2026-11-29
---

# Online quick: redial note overwrites the end line after a match ended

sim: no | size: small | blocked-by: none

Found while adding the closed-after-end dom case (src/game/app/online-quick-relay.dom.test.ts). After a forfeit-by-timeout the screen is `ended` with CONNECTION_LOST_TEXT. If the socket then closes and every redial fails, the `reconnecting` case in online-quick.ts (~line 288) still calls `view?.say(reconnectText(n))`, and the final `closed` event is swallowed by the `state === 'ended'` early break, so the line stays "Connection lost. Reconnecting (try 5)..." for good (only the 1006 redial path; the e2e at tests/e2e/online-result.spec.ts:277-296 never closes the socket, so it does not see it). Idea: skip the `say` for `reconnecting` when `state === 'ended'` (or restore `base` on the final closed). Add a dom case asserting the end line survives.
