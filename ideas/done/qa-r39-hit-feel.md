---
status: done
added: 2026-11-14
---

# QA r39 hit feel (heavier plain hits, WP merged as 0f810ec2)

Frames: ~/claudetmp/qa39/hit/fiara-hit-t00..t16.png (fiara vs treenoc, lava), pax-hit-t02.png (pax vs lavax, sand), curomo-hit-*.png, stage shots ~/claudetmp/qa39/s/stage-*-hit.png, tour ~/claudetmp/qa39/s/tour-fight-hit.png.

Better than r38:
- Contact core plus orange streak fan is now unmistakable at t00-t08; it lingers (still on screen at t08), which sells hit-stop.
- Foe turns a pale ghost wash while keeping its silhouette, so you can still see who got hit. Fiara-vs-Treenoc t00 reads well.
- Big damage number with a heavy outline; STUN chip appears in the top row at once.
- pax vs lavax capture now lands (r38: never landed in 40 steps).

Still weak, ordered by value:
1. Numbers too small relative to life: "7" on a 571 bar moves it a pixel. Street Fighter's light hit still chips visibly. Idea: show a brief white "lost life" ghost segment on the foe bar so the hit reads on the HUD.
2. Duplicate number: at t00 a second small "7" floats about 150 px to the right of the big one (Fiara hit, and the "9" on the Tour hit). Looks like a stale or double pop. Check hit-juice spawns one number only.
3. Multi-hit stacking (Pax vs Lavax t02): "3", "38", "8" overlap into an unreadable blob over the foe; stagger the pops or merge them into one growing total (combo counter).
4. The white core is a flat disc with no texture; at lava stage with a bright core it hides the foe's face for ~8 ticks. Smaller core, brighter ring, more shards.
5. Attacker does not move: no lunge or recoil, only the foe moves (same as r38 note). Even a 4 px forward nudge plus 1-frame stretch on the attacker would add weight.
6. No screen shake on a plain hit (reserved for supers is fine, but a 1-2 px 3-frame nudge is what MvC light hits have).

## Progress (2026-11-28, hit-feel-pops agent)

Items 2 and 3 were already addressed by 93e0267f6 (one lingering pop per plain hit, no HUD number alongside it; pops within 420 ms / 110 px merge); item 2 is not reproducible in code now. Remaining gap closed: a pop that lands past the merge window but near a live pop now starts one step (34 px, up to 3) higher (`popStaggerY`, `popNear` in hit-feel.ts, used by shock-view `pop`), so unmerged pops no longer print over each other. Open: items 1, 4, 5, 6 (4-6 were done 2026-11-14 per the earlier note; verify), HUD grey/gold numbers still rely on `clearOfPops`.

## Progress (2026-11-29, hit-feel-strike agent)

Verified in code: item 1 (white chip-drain trail, `hud-bar-painter.ts`), 2-3 (above), 6 (plain-hit shake in `event-fx.ts`) are shipped. Item 5 shipped now: the attacker gets a 120 ms, 4 px push toward the foe plus a 6 % stretch on a landed Arcade hit (`strikeAt` in `pose-motion.ts`, set in `pose-layer.ts`; off under reduced motion). Item 4 (core texture, smaller core) is the only open item and is untested here; no screenshot taken (offset is 4 px). Idea stays in brainstorm for item 4.

## Progress (2026-11-29, hit-feel-core agent)

Item 4 was already shipped by 93e0267f6 and the element-mark commits (8e1dcc962, 7c4f5e806): the core is element-shaped and tinted (flare, splash rings, earth dust plus amber shards, air slashes, void ring), never a white disc; radius 20-44 px by strength; 4-9 streaks per hit. Pinned now with a test in `hit-feel.test.ts` (radius cap, shard count grows with strength). No visual change, so no screenshot. All six items are now shipped; the idea can move to done after a fresh look at a lava-stage hit.

## Progress (2026-11-29, hit-feel-dup agent, item 2 re-check)

Item 2 is not real in current code; no fix needed. Spawn paths traced: `EventFx.hit` (src/game/fx/event-fx.ts ~l.172-176) computes `popped` (damage dealt, no reduced motion, strength < 3, scalePm >= 1000, sink.pop defined) and then calls `sink.number` (the only caller of the HUD `numberAt` / `ArcadeHudModel.spawn`) only when NOT popped; the pop is `sink.pop` -> `shock.pop`, a separate view. So a plain hit yields exactly one pop and zero HUD numbers. Spin repeat pulses (`spinPulse`) call `sink.number` only, with no pop. Pinned by the existing test "a popped plain hit shows one floating number: no HUD number beside it" in event-fx.test.ts (asserts 1 number for reduced, 0 extra when popped; also the "pops a larger damage number" test). HUD spawn merging (420 ms / 110 px) is covered in arcade-hud.test.ts and hud-numbers.test.ts. The r39 duplicate (~150 px right) predates 93e0267f6 (pop plus HUD number both drawn). All six items are shipped; the idea can move to done after a fresh look at a lava-stage hit.
