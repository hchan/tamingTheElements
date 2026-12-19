---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# Pin weak scripted-ai assertions (rest)

Pinned exact seeded values (measured twice, identical) in four files; each has one real reverted production mutation.

- arcade-observation: `fired` 6 (mutation: super reaction check `+ 20` in arcade.ts, fails).
- arcade-evasion: `oppRooted` 59 (mutation: `>> 1` on oppRooted in observation.ts, fails with 29).
- arcade-lava-match: `plants` 1, `firstPlant` 0 (mutation: lava range `foeDist > 5`, fails).
- arcade-tags: guarded 12, parried 7, perfectDodge 16, tags 6 (mutation: tagChoice `below - 150`, fails with 4 vs 6).

Left alone: arcade-wall `extra` (a data-derived value), arcade-gems/cc-ai `toBeDefined` on values the test sets up,
arcade-fatigue (memory slot set by the test), arcade-trap-rules-wiring (spy call counts, parametrised), arcade-tags unit rows.
