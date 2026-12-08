---
status: done
added: 2026-11-30
sim: no
size: small
parent: replays-and-training
---
# Router: accept a parameter on the replay hash
`resolveRoute` in `src/ui/router.ts` only tolerates a query on `#tutorial?`. Any other `#replay?...` hash falls through to the main menu, because it is not in `PLAIN_ROUTES` as typed. The replay route is named `replay`, not `replays`. Add a `replay?` prefix case like the tutorial one (the screen reads the fragment itself), with a unit test. This unblocks `replay-share-link`, which must not edit router.ts itself.
