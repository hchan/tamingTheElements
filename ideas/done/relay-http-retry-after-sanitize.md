---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# relay-http-retry-after-sanitize

RelayHttp.post accepted `-5`, `12abc`, `1.5` for the wait and rest() had no cap. Accept the header only as plain digits, the body only as a non-negative integer, and clamp rest() to 0..86400 s.
