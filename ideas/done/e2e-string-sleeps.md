---
status: done
added: 2026-12-13
priority: medium
---

# e2e string-form setTimeout sleeps

`page.evaluate('new Promise((r) => setTimeout(r, N))')` sleeps slipped past the e2e-raw-waits ratchet, which only counted Node-side `new Promise(... setTimeout ...)`.
Done: the ratchet's `countSleeps` also counts string and template literals with that shape (SLEEP_ALLOW stays empty); board-move-to-fight now waits on a
page-side clock condition (`waitFor` 450 ms since the card) and terrain-chips-water uses the shared `framesN` helper.
