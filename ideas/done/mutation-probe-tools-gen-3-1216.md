---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Mutation probe: tools/assets and tools/gen helpers, batch 3 (mutation-probe-tools-gen-3-1216)

32 hand mutations in bake-rig-math, hero-floor-args, write-atomic, bake-rig-args, png-lite, mirror-map-strips, gen-luts-pure, bake-source-hash and hero-floor-contrast, each run against its sibling tests. 13 survivors got cases in `tests/repo/tools-gen-3-mutation-probes.test.ts` (all red under their mutation, green clean): rq floor vs round, trs `-sin` sign, writeAtomic `force: true` and mode 0, png-lite paeth `pb <= pc` tie, average `>> 1`, trailing-data length check, zlib level 9, hero-floor-contrast palette default alpha, paeth tie, average filter, colour type 2 rejection, LUT `padStart(16)`.

Equivalent or untestable, no test: `d <= 90` -> `< 90` in sinQ16 (same table entry), paeth `pa <= pb` -> `<` (a tie there implies a == b), `buf.length < 8` -> `< 7` (signature check throws anyway), mirror `frame - 1 - ...` rewrite, bake-source-hash CRLF normalisation (needs a CRLF source file on disk). No source file changed; every mutation reverted.
