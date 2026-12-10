status: done
sim: no
size: S
added: 2026-12-08

# online-lobby-view-connecting-const

src/game/app/online-lobby-view.ts hard-codes 'Connecting...' (the not-connected note). Import and use the exported `CONNECTING_TEXT` from ./online-quick-model so the wording lives in one place. Same value, no behaviour change.
