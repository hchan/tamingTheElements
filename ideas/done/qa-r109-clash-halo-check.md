---
status: done
added: 2026-11-27
---

# Clash halos still cover heroes? (from QA r109 #7)

Source: `ideas/done/qa-r109-findings.md` item 7. The thinning part is in place: `src/game/fx/clash-fx.ts` dims the defence rings (guard, spike, flash) to `CLASH_DIM` = 0.35 during a clash burst. Still unverified: whether the big vortex and the damage numbers over both heroes still hide the silhouettes in Fire and Earth clashes.

Next step: one real-game screenshot pair (headless Chromium, `play-local` skill) of a Fire and an Earth clash. If both silhouettes read, close this idea. If not, fade the vortex on the defender while the attacker's effect plays. Visual work needs the screenshot before it is called done.

## Finding 2026-11-28 (not closed)

Screenshots: `.scratch/clash-shots/` in worktree wt-idea-b80 (fire-t2..t4, earth-t3..t4, *-full.png; gitignored, not committed).
Run: e2e router, `tests/e2e/zz-clash-shot.spec.ts` (throwaway, not committed), 2 passed on the Mac after PC fallback.

- Fire pair (Sindarosa vs Rokcore): both silhouettes read clearly, no vortex or damage numbers over them. But Sindarosa cast Flame (not a projectile), so no clash burst appeared.
- Earth pair (Rokcore vs Cyclonius): Rokcore reads clearly. Cyclonius is a tornado, so his silhouette is the vortex by design. Rokcore threw Pellet, Cyclonius had a live tornado, but no clash burst appeared.

So no clash was actually captured; the clash-halo question is still unverified. Next: pick projectile pairs that overlap on the same tick (e.g. both primaries at a short gap) and retake the pair.

## Shipped 2026-11-28 (qa-r109-clash-halo-check)

Captured real clashes (the projectile count drops after two were live) in Arcade for Sindarosa vs Rokcore, Rokcore vs Cyclonius and Sindarosa vs Cyclonius, via `tests/e2e/clash-halo-shot.spec.ts` (long gate: visual; it fails if no clash burst is captured). Screenshots in `.scratch/clash-shots/` (gitignored). Both silhouettes read in every pair: the burst ring is 36 px, the damage numbers sit above the heads, not on the bodies, and the defence rings are dimmed by `CLASH_DIM`. Cyclonius is a vortex by design. No vortex fade needed, no code change. Idea closed.
