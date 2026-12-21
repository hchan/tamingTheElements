---
status: idea
added: 2026-12-21
size: M
priority: high
sim: no
class: chore
---

# Make each e2e page boot cheaper

Goal: spec trims keep failing because page boots dominate (arcade-defence.spec.ts: 6 boots of 4-8 s in a 59 s spec). Merging boots is a dead end, so profile boot (page load to menu/match ready) and cut cost per boot, in test/dev builds only or without player-visible change. Target: boots at least 20% faster for the full e2e at 30 min or less.

## Profile (2026-12-21, PC short lane, scratch spec)

Warm boot to arena ready is only 1.5-1.6 s (cold 2.0 s): goto/JS 0.3 s, Preload of 173 images (24.5 MB) + 35 audio about 0.65-0.8 s, arena build about 0.5 s. The 4-8 s per boot seen in arcade-defence.spec.ts is therefore NOT asset preload; look at what else runs per boot there (lazy arcade chunk, round-1 intro stepping, waits, SwiftShader frame cost under load).
Possible cut, not taken: a test-build manifest subset for Preload (needs a safe per-scene asset list; best case saves about 0.3-0.5 s of about 1.5 s, borderline 20%, and risks missing textures in other specs; audio skip would break arcade-audio specs).
Next step: per-spec `performance.mark` around goto, waitForArena and the first step, to find where the 4-8 s goes.
Outcome: no change made; no before/after run (no safe cut identified).
