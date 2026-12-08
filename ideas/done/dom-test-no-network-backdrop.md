---
status: done
added: 2026-12-08
sim: no
size: S
---

# DOM tests of arcade-versus-results must not touch the network

`resultBackdrop` fetches the splash index, which printed `ECONNREFUSED ::1:3000` from `arcade-versus-results.dom.direct.test.ts`. Both
arcade-versus-results DOM tests now stub `fetch` (rejecting, as the sibling backdrop tests do), reset the splash index cache and unstub after each test.
