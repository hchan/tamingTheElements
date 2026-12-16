---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Mutation probes: net and platform helpers, batch 2

Hand-mutated 11 small pure helpers (link-quality, online-tuning, play-once, platform text, ability-text secs, idle-look); the one survivor (secs rounding, a floor swap) got a case in `src/game/net/net-platform-2-mutation-probes.test.ts`. All mutants now go red; every mutation reverted by `git checkout`, no production edits. src/game/replay (cursor, recorder) was not probed: it needs a real replay file, left for another batch.
