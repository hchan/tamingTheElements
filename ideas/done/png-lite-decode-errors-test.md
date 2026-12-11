---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# png-lite decode error paths test

tools/assets/png-lite.ts has no direct test. Add tests/repo/png-lite.test.ts covering every error message, RGB decode, filters 1-4, round trip, deterministic encode, truncated IDAT.
