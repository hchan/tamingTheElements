---
status: in-progress
added: 2026-12-17
priority: low
size: S
sim: no
---

# NETCODE.md: fix stale Command size and "no network code" claims, pin session defaults

`docs/NETCODE.md` said a `Command` is 2 bytes (checklist) while `src/core/net/packet.ts` sends each as a u32 (18 bits), and said no real network code exists although play runs through the relay. Fix both and pin the defaults the doc states (input delay 2/4, 64 inputs, 4 hashes, hashInterval 50, timeouts 250 and 1500, 64-tick hash history, ring depth window + 2) in `tests/repo/netcode-doc-session-consts.test.ts`. Docs and tests only; no src/core change.
