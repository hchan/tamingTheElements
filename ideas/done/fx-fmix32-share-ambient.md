---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Share fmix32 between ambient fx hashes

`ambient-overlays.ts` `mix()` and `ambient-weather.ts` `hash()` each inlined the murmur3 finaliser. Both now call `fmix32` from the leaf `src/game/fx/int-hash.ts`; output is bit-identical (pinned by a known-value case in `int-hash.test.ts`). No src/core change.
