---
status: done
added: 2026-12-08
sim: no
size: S
---

# Strengthen toBeDefined/toBeTruthy tests, round 12

Replace bare existence checks with the real value in a batch of tests/repo, src/testing/net, src/game/scenes and src/game/audio test files. Tests only.

Done: all 17 bare checks replaced with the real value or shape (CSS selectors, revision hash, sheet url, hex colour, ping frame, Uint8Array, checkpoint tuple, etc.). No genuine existence-only checks left; narrowing guards kept their message and now assert a value.
