---
status: done
added: 2026-11-30
---

# Table test for the pure stepRematch reducer

`stepRematch` in `src/game/app/online-rematch.ts` is only exercised through `RematchFlow`. Add a table test calling it directly:
started/requeue states stay unchanged for every input, a second 'again' changes nothing, 'again' after the peer offered goes to
pairing and returns send 'offer', peerLeft requeues. Test-only, no source change.
