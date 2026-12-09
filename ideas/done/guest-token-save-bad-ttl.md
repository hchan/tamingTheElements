---
status: done
sim: no
size: S
priority: low
added: 2026-12-08
---

# Guest token save with a bad ttl

`save(value, ttlMs)` wrote NaN as `until: null` and a negative ttl as an already-expired token. Now NaN or ttl <= 0 clears the key and writes nothing; Infinity still stores a token capped at MAX_GUEST_TOKEN_MS.
