---
status: done
sim: no
size: S
added: 2026-12-01
---
# PC down flag TTL matches the probe's down cache

One false "down" probe wrote a shared flag that blocked every gate for 90 s, while the probe cache's down entry lasts 15 s (DOWN_TTL_SEC in pc-probe.ts). FLAG_TTL_SEC in tools/ci/pc-flag.ts is now a local 15.

Done: FLAG_TTL_SEC = 15 with a comment tying it to DOWN_TTL_SEC; test in tests/repo/pc-flag.test.ts (20 s old down flag ignored, 5 s old still 94).
