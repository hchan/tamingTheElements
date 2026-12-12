---
status: done
added: 2026-12-12
priority: medium
kind: art
sim: no
size: S
---

# Ember Moth bomb barely visible in flight

Follow-up of [fiara-ember-moth-followups](../done/fiara-ember-moth-followups.md). The real-game shot (PC e2e, `tests/e2e/fiara-ember-moth-shot.spec.ts`, 2026-12-12) shows the moth painter drawing (scorch and rim instead of the plain bomb), but at full frame the moth is a tiny faint ember mark inside the orange blast-warning square beside Fiara. It does not read as a moth.

- Make the moth larger and brighter (wing silhouette readable at 1280x720), keeping Fiara's rigged and baked look.
- Art session (tte-art-gpu-server) owns the art; the art-director agent approves; re-shoot with the same spec.

2026-12-12 audit: open: the moth is still a tiny faint ember mark at 1280x720 (merge 9f2a167aa only filed this idea); needs the larger, brighter wing silhouette, art-director approval and a re-shoot with fiara-ember-moth-shot.spec.ts.

2026-12-12 (builder, branch ember-moth-vis): code-only pass in paintEmberMoth: MOTH_SCALE 1.8 (wing span about 36 to about 65 px armed), higher wing alpha, filled glow wing plus a strong rim, bigger trail and hover; wing-span bounds test added. Needs the re-shoot and art-director verdict.

2026-12-12: visibility pass merged (MOTH_SCALE 2.3, halo, rim; art-director: size and visibility OK). Still open (art-director round 2): moth silhouette reads as a bow-tie; draw curved two-lobe wings (larger upper, smaller lower) with orange-to-ember fill, a visible thick dark body and two curved ~3 px antennae in front, warm glow behind; check the flap phase is tick-driven (two frames 6 ticks apart showed the same pose).

2026-12-12 (ember-moth-shape): paintEmberMoth reshaped: each wing is two rounded 14-point lobes (larger upper, smaller lower, flap lifts the upper), three stacked fills (ember, orange, bright) with a warm glow behind, thick dark body ellipse plus head and two curved 3 px antennae drawn last; flap phase was already tick-driven (trapPhase t = tick / 50, frozen only for reduced motion). Verdict after re-shoot below.
Verdict (PC e2e 20261212-123436-short-7a3af1, 2 shots): the moth now reads as a moth/butterfly at 1280x720: four rounded cream-rimmed lobes, orange fill, two antennae and a head. Remaining: the dark body is faint against the dark floor and the rim is thin cream, so it is more 'outlined butterfly' than a rich ember-shaded wing; wing orange stacks are subtle. The two shots differ slightly (wing lift), so the flap is tick-driven. Art-director approval still pending.
Art-director 2026-12-12 on ember-moth-shape: APPROVE-WITH-FOLLOWUP (silhouette reads as a moth; no Blocker/Major). Follow-up (minor): ember speckle or darker wing-vein pass to drop the clean vector look, rim alpha about 0.7, body near-black ember so it shows inside the wings, keep the glow off the trap square (it reads as a second orange disc).
2026-12-12 (branch ember-moth-polish, NOT merged, 2 review rounds used): adding veins/speckles plus the art-director's colour list (mid 0xc04a10 0.92, core 0xd8581a on both lobes, rim 0xe89040 0.7) left the wings as near-transparent outlines in the PC shot (20261212-124532-short-c1d9da); the first pass blew out to cream. Main keeps the approved two-lobe version. Next try: check why the lobe fills render faint (tone() output or fill alpha), compare against main's fill in one screenshot before adding detail.
2026-12-12 (branch ember-moth-fill): cause of faint wings: fill alpha was already 0.95, but every fill went through tone()/mute (dark 0.4-0.8, keep 0.35-0.8), giving 0x35231e, 0x9e5f2e (dark brown) under an additive cream rim and glow; moved raw orange 0xf08a24, 0xc4521a, 0x7a2a0e (ember towards the body), alpha 0.92, dark veins, rim 0.7 into src/game/fx/moth-wing.ts. Shot verdict below.
Art-director 2026-12-12 on ember-moth-fill: APPROVE-WITH-FOLLOWUP (solid ember-orange wings, visible on the dark floor). Minor, not pursued: faint vein/mottle texture on the flat fill; rim 0.55 if it fights the UI.
